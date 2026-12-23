package dev.onkar.portfolio.analytics;

import dev.onkar.portfolio.AppProperties;
import java.sql.Types;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Repository;

@Repository
public class AnalyticsRepository {
    private static final Logger log = LoggerFactory.getLogger(AnalyticsRepository.class);
    private static final String SINCE = " FROM app.chat_events WHERE created_at >= now() - make_interval(days => :days) ";

    private final JdbcClient jdbc;
    private final AppProperties properties;

    public AnalyticsRepository(JdbcClient jdbc, AppProperties properties) {
        this.jdbc = jdbc;
        this.properties = properties;
    }

    /** Metrics must never break a visitor's answer, so failures are only logged. */
    public void record(ChatEvent event) {
        try {
            jdbc.sql("""
                    INSERT INTO app.chat_events (session_id, category, project, answered, error, latency_ms,
                                                 first_token_ms, input_tokens, output_tokens)
                    VALUES (:session, :category, :project, :answered, :error, :latency, :firstToken, :input, :output)
                    """)
                    .param("session", event.sessionId())
                    .param("category", event.category())
                    .param("project", event.project(), Types.VARCHAR)
                    .param("answered", event.answered())
                    .param("error", event.error())
                    .param("latency", event.latencyMs())
                    .param("firstToken", event.firstTokenMs(), Types.INTEGER)
                    .param("input", event.inputTokens())
                    .param("output", event.outputTokens())
                    .update();
        } catch (DataAccessException error) {
            log.warn("could not record chat metrics: {}", error.getClass().getSimpleName());
        }
    }

    public Map<String, Object> summary(int days) {
        Map<String, Object> totals = jdbc.sql("""
                SELECT count(DISTINCT session_id)                                    AS "conversations",
                       count(*)                                                      AS "messages",
                       count(*) FILTER (WHERE error)                                 AS "errors",
                       coalesce(round(avg((error)::int), 4), 0)                      AS "errorRate",
                       count(*) FILTER (WHERE NOT answered AND NOT error)            AS "unanswered",
                       coalesce(round(avg(latency_ms)), 0)                           AS "averageLatencyMs",
                       coalesce(percentile_cont(0.95) WITHIN GROUP (ORDER BY latency_ms), 0) AS "p95LatencyMs",
                       coalesce(round(avg(first_token_ms)), 0)                       AS "averageFirstTokenMs",
                       coalesce(sum(input_tokens), 0)                                AS "inputTokens",
                       coalesce(sum(output_tokens), 0)                               AS "outputTokens"
                """ + SINCE)
                .param("days", days)
                .query()
                .singleRow();
        return Map.of(
                "days", days,
                "totals", totals,
                "categories", grouped("category", "TRUE", days),
                "unansweredCategories", grouped("category", "NOT answered AND NOT error", days),
                "requestedProjects", grouped("project", "project IS NOT NULL", days));
    }

    private List<Map<String, Object>> grouped(String column, String condition, int days) {
        // Column and condition are constants from this class, never request input.
        return jdbc.sql("SELECT " + column + " AS \"name\", count(*) AS \"count\"" + SINCE
                        + "AND " + condition + " GROUP BY 1 ORDER BY 2 DESC, 1")
                .param("days", days)
                .query()
                .listOfRows();
    }

    @Scheduled(initialDelayString = "PT1M", fixedDelayString = "P1D")
    public void deleteExpired() {
        jdbc.sql("DELETE FROM app.chat_events WHERE created_at < now() - make_interval(days => :days)")
                .param("days", properties.analyticsRetentionDays())
                .update();
    }
}
