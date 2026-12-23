**@bonloujs/core v1.0.32**

***

# bonlou

> **Previously known as:** `bytekit` (v3.2.2 and earlier), `@sebamar88/utils` (v0.1.9 and earlier)

**EN:** A lean, high-performance TypeScript toolkit focused on **Isomorphic HTTP Networking** and **Advanced Async Utilities**. Deep-zero dependencies.  
**ES:** Un toolkit TypeScript ligero y de alto rendimiento enfocado en **Networking HTTP Isomórfico** y **Utilidades Asíncronas Avanzadas**. Cero dependencias.

## 📊 Status / Estado

[![CI](https://github.com/sebamar88/Bonlou/workflows/CI/badge.svg)](https://github.com/sebamar88/Bonlou/actions/workflows/ci.yml)
[![Coverage](https://codecov.io/gh/sebamar88/Bonlou/branch/main/graph/badge.svg)](https://codecov.io/gh/sebamar88/Bonlou)
[![CodeQL](https://github.com/sebamar88/Bonlou/workflows/CodeQL%20Security%20Analysis/badge.svg)](https://github.com/sebamar88/Bonlou/actions/workflows/codeql.yml)
[![npm version](https://img.shields.io/npm/v/@bonloujs/core.svg?style=flat-square)](https://www.npmjs.com/package/@bonloujs/core)
[![npm downloads](https://img.shields.io/npm/dm/@bonloujs/core.svg?style=flat-square)](https://www.npmjs.com/package/@bonloujs/core)
[![Bundle Size](https://img.shields.io/bundlephobia/minzip/@bonloujs/core?style=flat-square&label=gzip%20size)](https://bundlephobia.com/package/@bonloujs/core)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](https://opensource.org/licenses/MIT)

---

## ✨ Highlights / Características

- 🌐 **Isomorphic ApiClient:** Works on Node.js 18+ and modern browsers (native fetch).
- 🛡️ **Schema Validation:** Built-in adapters for Zod and Valibot. Fully typed responses.
- 🔁 **HTTP Resilience:** Retries, Circuit Breaker, Rate Limiting, Request Cache, and Deduplication out of the box.
- ⚡ **Async Toolkit:** A powerful set of tools for concurrency (`parallel`, `race`), timing (`sleep`, `timeout`), and execution control (`retry`, `debounce`, `throttle`).
- 📦 **Deep-Zero Dependencies:** No external runtime packages added to your bundle.
- 🪵 **Observability:** Structured logging and performance profiling modules.
- 🎯 **95%+ Test Coverage:** Rigorously tested core.

## 🚀 Quick Start / Inicio Rápido

### Installation / Instalación

```bash
npm install @bonloujs/core
# or / o
pnpm add @bonloujs/core
# or / o
yarn add @bonloujs/core
```

### 1. HTTP Client with Schema Validation (Zod)

```ts
import { ApiClient } from "@bonloujs/core/api-client";
import { zodAdapter } from "@bonloujs/core/schema-adapter";
import { z } from "zod";

const UserSchema = z.object({
    id: z.number(),
    name: z.string(),
});

const http = new ApiClient({
    baseUrl: "https://api.my-service.com",
    retryPolicy: { maxAttempts: 3 }, // Automatic retries
    circuitBreaker: { failureThreshold: 5 } // Prevent cascading failures
});

// The response is safely validated and typed as { id: number, name: string }
const user = await http.get("/users/1", {
    validateResponse: zodAdapter(UserSchema)
});
```

### 2. Async Toolkit

```ts
import { parallel, retry, sleep, debounceAsync } from "@bonloujs/core/async";

// Retry an async operation automatically
const data = await retry(fetchDataFromUnstableAPI, {
    maxAttempts: 5,
    delayMs: 1000,
    backoff: "exponential"
});

// Run tasks in parallel with a concurrency limit
const results = await parallel(tasks, { concurrency: 3 });

// Debounce an async function
const fetchSuggestions = debounceAsync(api.getSuggestions, { waitMs: 300 });
```

### 3. Modular Imports / Importaciones Modulares

Bonlou is fully tree-shakeable. You can import exactly what you need:

```ts
import { ApiClient } from "@bonloujs/core/api-client";
import { Logger } from "@bonloujs/core/logger";
import { retry, timeout } from "@bonloujs/core/async";
import { UrlSlugHelper } from "@bonloujs/core/url-slug-helper";
```

## 📚 Core Modules

### 🔧 Networking & Resilience
- **`ApiClient`** - Typed HTTP client with interceptors, retries, and schema validation support.
- **`SchemaAdapter`** - Generic adapter to plug your favorite validation library (Zod, Valibot).
- **`RetryPolicy` & `CircuitBreaker`** - Prevent failures and handle flaky endpoints.
- **`RequestCache` & `RequestDeduplicator`** - Optimize your network bandwidth.
- **`RateLimiter`** - Throttle your outbound requests.

### ⚡ Async Toolkit
- Concurrency: **`parallel`**, **`race`**, **`allSettled`**, **`sequential`**.
- Execution: **`retry`**, **`debounceAsync`**, **`throttleAsync`**.
- Timing: **`sleep`**, **`timeout`**.

### 🛠️ Key Helpers
- **`Logger` & `Profiler`** - Structured logs and performance monitoring.
- **`UrlSlugHelper`** - Generate SEO-friendly URL slugs.
- **`QueryStringHelper`** - Powerful object-to-query-string serialization.
- **`FileUploadHelper`**, **`StreamingHelper`**, **`WebSocketHelper`** - Specialized network tasks.
- **`EventEmitter`**, **`DiffUtils`**, **`CacheManager`**, **`CryptoUtils`**.

## 🤝 Contributing / Contribuir

**EN:** Contributions are welcome! Please read our contributing guidelines and feel free to submit issues and pull requests.  
**ES:** ¡Las contribuciones son bienvenidas! Lee nuestras guías de contribución y no dudes en enviar issues y pull requests.

## 📄 License / Licencia

MIT © [Sebastián Martinez](https://github.com/sebamar88)
