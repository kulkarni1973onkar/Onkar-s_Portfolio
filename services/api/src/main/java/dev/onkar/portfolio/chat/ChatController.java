package dev.onkar.portfolio.chat;

import dev.onkar.portfolio.AppProperties;
import dev.onkar.portfolio.analytics.AnalyticsRepository;
import dev.onkar.portfolio.analytics.ChatEvent;
import dev.onkar.portfolio.limit.RateLimiter;
import dev.onkar.portfolio.limit.TokenBudget;
import dev.onkar.portfolio.web.ApiException;
import dev.onkar.portfolio.web.ClientResolver;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@RestController
@RequestMapping("/api/v1/chat")
public class ChatController {
    private static final Logger log = LoggerFactory.getLogger(ChatController.class);
    /** Rough allowance for the system prompt, retrieved context and the longest permitted answer. */
    static final long PROMPT_AND_ANSWER_TOKENS = 3_000;
    private static final Duration MAX_STREAM = Duration.ofSeconds(55);

    private final AppProperties properties;
    private final ClientResolver clients;
    private final RateLimiter limiter;
    private final TokenBudget budget;
    private final AiClient ai;
    private final AnalyticsRepository analytics;
    private final JsonMapper json;

    public ChatController(AppProperties properties, ClientResolver clients, RateLimiter limiter, TokenBudget budget,
            AiClient ai, AnalyticsRepository analytics, JsonMapper json) {
        this.properties = properties;
        this.clients = clients;
        this.limiter = limiter;
        this.budget = budget;
        this.ai = ai;
        this.analytics = analytics;
        this.json = json;
    }

    @GetMapping("/status")
    Map<String, Boolean> status() {
        return Map.of("available", budget.hasRoom() && ai.available());
    }

    @PostMapping(produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    ResponseEntity<StreamingResponseBody> chat(@Valid @RequestBody ChatRequest body, HttpServletRequest request) {
        String client = clients.resolve(request);
        if (!limiter.allow("chat:" + client, properties.chatPerMinute(), Duration.ofMinutes(1))) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many messages. Please wait a minute.");
        }
        long characters = body.message().length()
                + body.history().stream().mapToLong(turn -> turn.content().length()).sum();
        long estimatedTokens = characters / 4 + PROMPT_AND_ANSWER_TOKENS;
        if (!budget.tryReserve(estimatedTokens)) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "The assistant has reached today's usage limit.");
        }

        Recording recording = new Recording(body, estimatedTokens);
        InputStream upstream;
        try {
            upstream = ai.stream(body.message(), body.history());
        } catch (ApiException error) {
            budget.settle(estimatedTokens, 0);
            recording.failed = true;
            recording.save();
            throw error;
        }

        return ResponseEntity.ok()
                .contentType(MediaType.TEXT_EVENT_STREAM)
                .header("Cache-Control", "no-cache, no-transform")
                .header("X-Accel-Buffering", "no")
                .body(output -> relay(upstream, output, recording));
    }

    /**
     * Forwards events as they arrive. The internal "meta" event carries usage for
     * analytics and is not sent to the browser.
     */
    private void relay(InputStream upstream, OutputStream output, Recording recording) {
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(upstream, StandardCharsets.UTF_8))) {
            String event = "";
            String line;
            while ((line = reader.readLine()) != null) {
                if (System.nanoTime() - recording.started > MAX_STREAM.toNanos()) {
                    break;
                }
                if (line.startsWith("event: ")) {
                    event = line.substring(7);
                } else if (line.startsWith("data: ")) {
                    String data = line.substring(6);
                    if (event.equals("meta")) {
                        recording.read(json.readTree(data));
                        continue;
                    }
                    if (event.equals("token") && recording.firstTokenMs == null) {
                        recording.firstTokenMs = recording.elapsed();
                    }
                    recording.completed |= event.equals("done");
                    recording.failed |= event.equals("error");
                    write(output, event, data);
                }
            }
            if (!recording.completed && !recording.failed) {
                recording.failed = true;
                write(output, "error", "{\"message\":\"The answer was interrupted. Please try again.\"}");
            }
        } catch (IOException | RuntimeException error) {
            // Usually the visitor closed the panel; anything else is logged without content.
            log.warn("chat stream ended early: {}", error.getClass().getSimpleName());
            recording.failed |= !(error instanceof IOException);
        } finally {
            recording.save();
        }
    }

    private static void write(OutputStream output, String event, String data) throws IOException {
        output.write(("event: " + event + "\ndata: " + data + "\n\n").getBytes(StandardCharsets.UTF_8));
        output.flush();
    }

    private final class Recording {
        private final ChatRequest request;
        private final long reserved;
        private final long started = System.nanoTime();
        private String category = "unknown";
        private String project;
        private boolean answered;
        private boolean completed;
        private boolean failed;
        private Integer firstTokenMs;
        private Integer inputTokens;
        private int outputTokens;

        private Recording(ChatRequest request, long reserved) {
            this.request = request;
            this.reserved = reserved;
        }

        private int elapsed() {
            return (int) Duration.ofNanos(System.nanoTime() - started).toMillis();
        }

        private void read(JsonNode meta) {
            category = truncate(meta.path("category").asString("unknown"), 32);
            project = meta.path("project").isString() ? truncate(meta.path("project").asString(""), 80) : null;
            answered = meta.path("answered").asBoolean(false);
            inputTokens = meta.path("inputTokens").asInt(0);
            outputTokens = meta.path("outputTokens").asInt(0);
        }

        private void save() {
            // Without usage figures the estimate stays reserved, which errs on the side of caution.
            if (inputTokens != null) {
                budget.settle(reserved, inputTokens + outputTokens);
            }
            analytics.record(new ChatEvent(request.sessionId(), category, project, answered, failed, elapsed(),
                    firstTokenMs, inputTokens == null ? 0 : inputTokens, outputTokens));
        }

        private static String truncate(String value, int max) {
            return value.length() <= max ? value : value.substring(0, max);
        }
    }
}
