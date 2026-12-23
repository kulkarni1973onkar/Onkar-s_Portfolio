---
title: Guarding a Public LLM Endpoint with Spring Boot
description: Rate limits, request limits, a daily token budget and private analytics for a public chat assistant.
category: Backend Engineering
date: 2026-12-23
published: true
---

A chat box on a public website is an open invitation to spend someone else's model credits. This note covers the guard rails in the Spring Boot API I built for this portfolio's assistant. The live site currently runs a simpler route inside Next.js, so this service is not deployed here. The code is in `services/api`.

## Keep the key on the server

In this design the browser talks only to the site's own `/api/chat` route. That forwards to a Spring Boot service, which calls the Python AI service. Only the AI service holds the model key.

```flow
Browser: Chat panel
Next.js: Same-origin proxy
Spring Boot: Validation | Rate limit | Token budget
AI service: Retrieval | Model call
```

## Bound every request

- Bean Validation limits message length, history length and roles.
- The history accepts only `user` and `assistant` turns, so a visitor cannot smuggle in a system message.
- The model call has a maximum output token count and a timeout.

## Limit the rate and the total

Each client gets a fixed window of requests per minute. A second limit caps the estimated tokens used per day across all visitors, so a distributed burst still cannot run up an unbounded bill.

```java
if (!budget.tryReserve(estimatedTokens)) {
    throw new ApiException(HttpStatus.TOO_MANY_REQUESTS,
        "The assistant has reached today's usage limit.");
}
```

The counters live in memory, which is right for one instance. Running several would need a shared store such as Redis.

## Stream the answer

Responses are Server-Sent Events. The API relays them as they arrive and records latency and token usage when the stream ends.

## Record metrics, not conversations

The analytics table stores a random per-tab session id (to count conversations), a question category, the project asked about, latency, token counts, whether an answer was found and an error flag. It does not store message text or IP addresses, and rows are deleted after 90 days.

## Treat instructions in content as data

Prompt injection cannot be solved by one filter. The layers here are: a fixed system prompt, retrieved text wrapped and labelled as untrusted data, no tools the model can call, and a knowledge base containing only public facts. Even a successful injection has nothing private to reveal and nothing to execute.
