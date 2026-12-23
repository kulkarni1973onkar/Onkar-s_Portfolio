package dev.onkar.portfolio;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("app")
public record AppProperties(
        String aiUrl,
        String aiToken,
        String proxySecret,
        boolean allowDirect,
        String adminToken,
        List<String> allowedOrigins,
        int chatPerMinute,
        int contactPerTenMinutes,
        long dailyTokenBudget,
        int analyticsRetentionDays,
        String contactRecipient,
        String mailFrom,
        boolean mailEnabled) {

    public AppProperties {
        allowedOrigins = allowedOrigins == null
                ? List.of()
                : allowedOrigins.stream().filter(origin -> !origin.isBlank()).toList();
    }
}
