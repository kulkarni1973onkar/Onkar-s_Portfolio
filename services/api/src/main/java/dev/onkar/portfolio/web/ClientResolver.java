package dev.onkar.portfolio.web;

import dev.onkar.portfolio.AppProperties;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Identifies the visitor for rate limiting. The forwarded address is trusted only
 * when the caller proves it is the website's server by sending the shared secret.
 */
@Component
public class ClientResolver {
    private final AppProperties properties;

    public ClientResolver(AppProperties properties) {
        this.properties = properties;
    }

    public String resolve(HttpServletRequest request) {
        if (Secrets.matches(properties.proxySecret(), request.getHeader("X-Proxy-Secret"))) {
            String forwarded = request.getHeader("X-Client-Ip");
            return forwarded == null || forwarded.isBlank() ? "website" : forwarded;
        }
        if (properties.allowDirect()) {
            return request.getRemoteAddr();
        }
        throw new ApiException(HttpStatus.FORBIDDEN, "Direct access is not allowed.");
    }
}
