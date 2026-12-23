package dev.onkar.portfolio.analytics;

import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Private usage metrics. Requires the admin bearer token. */
@RestController
@RequestMapping("/api/v1/admin")
public class AdminController {
    private final AnalyticsRepository analytics;

    public AdminController(AnalyticsRepository analytics) {
        this.analytics = analytics;
    }

    @GetMapping("/analytics")
    Map<String, Object> analytics(@RequestParam(defaultValue = "30") int days) {
        return analytics.summary(Math.clamp(days, 1, 365));
    }
}
