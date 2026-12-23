package dev.onkar.portfolio.limit;

import dev.onkar.portfolio.AppProperties;
import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class LimitConfig {
    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }

    @Bean
    RateLimiter rateLimiter(Clock clock) {
        return new RateLimiter(clock);
    }

    @Bean
    TokenBudget tokenBudget(AppProperties properties, Clock clock) {
        return new TokenBudget(properties.dailyTokenBudget(), clock);
    }
}
