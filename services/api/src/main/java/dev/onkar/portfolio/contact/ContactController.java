package dev.onkar.portfolio.contact;

import dev.onkar.portfolio.AppProperties;
import dev.onkar.portfolio.limit.RateLimiter;
import dev.onkar.portfolio.web.ApiException;
import dev.onkar.portfolio.web.ClientResolver;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.time.Duration;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Emails a contact-form message. Nothing is stored or logged. It answers
 * "delivered" only when the mail server accepted the message; otherwise "relay"
 * tells the website to use its browser-side email service.
 */
@RestController
@RequestMapping("/api/v1/contact")
public class ContactController {
    private static final Logger log = LoggerFactory.getLogger(ContactController.class);

    private final AppProperties properties;
    private final ClientResolver clients;
    private final RateLimiter limiter;
    private final JavaMailSender mail;

    public ContactController(AppProperties properties, ClientResolver clients, RateLimiter limiter, JavaMailSender mail) {
        this.properties = properties;
        this.clients = clients;
        this.limiter = limiter;
        this.mail = mail;
    }

    @PostMapping
    Map<String, String> send(@Valid @RequestBody ContactRequest body, HttpServletRequest request) {
        String client = clients.resolve(request);
        if (!limiter.allow("contact:" + client, properties.contactPerTenMinutes(), Duration.ofMinutes(10))) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many messages. Please try again later.");
        }
        if (body.website() != null && !body.website().isBlank()) {
            return Map.of("status", "delivered");
        }
        if (!properties.mailEnabled() || properties.contactRecipient().isBlank()) {
            return Map.of("status", "relay");
        }

        SimpleMailMessage message = new SimpleMailMessage();
        message.setTo(properties.contactRecipient());
        if (!properties.mailFrom().isBlank()) {
            message.setFrom(properties.mailFrom());
        }
        message.setReplyTo(body.email());
        message.setSubject("[Portfolio] " + body.subject().replaceAll("[\\r\\n]+", " "));
        message.setText("From: " + body.name() + " <" + body.email() + ">\n\n" + body.message());
        try {
            mail.send(message);
            return Map.of("status", "delivered");
        } catch (MailException error) {
            log.warn("contact email failed: {}", error.getClass().getSimpleName());
            return Map.of("status", "relay");
        }
    }
}
