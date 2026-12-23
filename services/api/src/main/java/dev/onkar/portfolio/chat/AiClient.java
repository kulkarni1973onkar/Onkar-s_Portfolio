package dev.onkar.portfolio.chat;

import dev.onkar.portfolio.AppProperties;
import dev.onkar.portfolio.web.ApiException;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/** Calls the Python retrieval and generation service. */
@Component
public class AiClient {
    private final AppProperties properties;
    private final JsonMapper json;
    private final HttpClient http = HttpClient.newBuilder()
            .version(HttpClient.Version.HTTP_1_1)
            .connectTimeout(Duration.ofSeconds(5))
            .build();

    public AiClient(AppProperties properties, JsonMapper json) {
        this.properties = properties;
        this.json = json;
    }

    public boolean available() {
        try {
            HttpResponse<String> response = http.send(
                    request("/v1/status", Duration.ofSeconds(5)).GET().build(), HttpResponse.BodyHandlers.ofString());
            return response.statusCode() == 200 && json.readTree(response.body()).path("available").asBoolean(false);
        } catch (IOException | RuntimeException error) {
            return false;
        } catch (InterruptedException error) {
            Thread.currentThread().interrupt();
            return false;
        }
    }

    /** Opens the server-sent event stream. The caller must close it. */
    public InputStream stream(String message, List<ChatRequest.Turn> history) {
        String body = json.writeValueAsString(Map.of("message", message, "history", history));
        try {
            HttpResponse<InputStream> response = http.send(
                    request("/v1/chat/stream", Duration.ofSeconds(40))
                            .header("Content-Type", "application/json")
                            .POST(HttpRequest.BodyPublishers.ofString(body))
                            .build(),
                    HttpResponse.BodyHandlers.ofInputStream());
            if (response.statusCode() != 200) {
                response.body().close();
                throw unavailable();
            }
            return response.body();
        } catch (IOException error) {
            throw unavailable();
        } catch (InterruptedException error) {
            Thread.currentThread().interrupt();
            throw unavailable();
        }
    }

    private HttpRequest.Builder request(String path, Duration timeout) {
        return HttpRequest.newBuilder(URI.create(properties.aiUrl().replaceAll("/$", "") + path))
                .timeout(timeout)
                .header("Authorization", "Bearer " + properties.aiToken());
    }

    private static ApiException unavailable() {
        return new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "The assistant is unavailable right now.");
    }
}
