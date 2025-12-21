# API Documentation

## Overview

Timer GIF Generator API pozwala na generowanie animowanych GIF-ów z odliczaniem czasu wstecz. API działa na Cloudflare Workers i zwraca animowane GIF-y pokazujące pozostały czas do określonej daty.

## Base URL

```
https://your-worker.workers.dev
```

## Authentication

API może być zabezpieczone za pomocą HMAC-SHA256 signature verification. Jeśli zmienna środowiskowa `SECRET_KEY` jest ustawiona, wszystkie żądania muszą zawierać poprawny parametr `sig`.

## Endpoints

### GET /timer

Generuje animowany GIF z odliczaniem czasu wstecz.

#### Request

**URL Parameters:**

| Parameter     | Type    | Required       | Default  | Description                                           |
| ------------- | ------- | -------------- | -------- | ----------------------------------------------------- |
| `end`         | string  | ✅ Yes         | -        | Target date/time in ISO 8601 format                   |
| `bg`          | string  | ❌ No          | `ffffff` | Background color (hex without #)                      |
| `color`       | string  | ❌ No          | `000000` | Text color (hex without #)                            |
| `labelColor`  | string  | ❌ No          | `666666` | Label color (hex without #)                           |
| `scale`       | number  | ❌ No          | `1.0`    | Image scale multiplier (0.1-5.0)                      |
| `transparent` | boolean | ❌ No          | `false`  | Transparent background                                |
| `frames`      | number  | ❌ No          | `120`    | Number of frames to generate (10-300). Lower = less CPU usage |
| `interval`    | number  | ❌ No          | `1`      | Generate frame every N seconds (1-60). Higher = less CPU usage |
| `dpi`         | number  | ❌ No          | `96`     | Rendering resolution (72-300). Lower = faster, higher = better quality |
| `sig`         | string  | ⚠️ Conditional | -        | HMAC-SHA256 signature (required if SECRET_KEY is set) |

#### Response

**Success (200 OK):**

- **Content-Type**: `image/gif`
- **Body**: Binary GIF file
- **Headers**:
  - `Cache-Control: public, max-age=60`

**Error Responses:**

| Status Code | Description                               |
| ----------- | ----------------------------------------- |
| `400`       | Missing required parameter `end`          |
| `403`       | Invalid or missing signature              |
| `404`       | Invalid path (only `/timer` is supported) |
| `500`       | Server error during GIF generation        |

#### Examples

**Basic Request:**

```
GET /timer?end=2025-12-31T23:59:59Z
```

**With Custom Colors:**

```
GET /timer?end=2025-12-31T23:59:59Z&bg=000000&color=ffffff&labelColor=888888
```

**With Scaling:**

```
GET /timer?end=2025-12-31T23:59:59Z&scale=2.0
```

**With Transparent Background:**

```
GET /timer?end=2025-12-31T23:59:59Z&bg=ffffff&transparent=true
```

**With CPU Optimization (fewer frames, lower DPI):**

```
GET /timer?end=2025-12-31T23:59:59Z&frames=60&dpi=72&interval=2
```

**Maximum CPU Optimization:**

```
GET /timer?end=2025-12-31T23:59:59Z&frames=30&dpi=72&interval=5
```

**With Signature (when SECRET_KEY is set):**

```
GET /timer?end=2025-12-31T23:59:59Z&bg=000000&color=ffffff&sig=a1b2c3d4e5f6...
```

## Signature Generation

When `SECRET_KEY` is set, all requests must include a valid `sig` parameter.

### Algorithm

1. Extract all URL parameters except `sig`
2. Sort parameters alphabetically by key
3. Create query string: `key1=value1&key2=value2&...`
4. Calculate HMAC-SHA256 using `SECRET_KEY`
5. Convert to hexadecimal string

### Example Implementation

**JavaScript/Node.js:**

```javascript
const crypto = require('crypto');

function generateSignature(params, secretKey) {
	const sorted = Object.entries(params)
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([key, value]) => `${key}=${value}`)
		.join('&');

	return crypto.createHmac('sha256', secretKey).update(sorted).digest('hex');
}

// Usage
const params = {
	end: '2025-12-31T23:59:59Z',
	bg: '000000',
	color: 'ffffff',
};

const signature = generateSignature(params, 'your-secret-key');
const url = `/timer?end=${params.end}&bg=${params.bg}&color=${params.color}&sig=${signature}`;
```

**Python:**

```python
import hmac
import hashlib
from urllib.parse import urlencode

def generate_signature(params: dict, secret_key: str) -> str:
    sorted_params = sorted(params.items())
    query_string = '&'.join(f'{k}={v}' for k, v in sorted_params)

    return hmac.new(
        secret_key.encode(),
        query_string.encode(),
        hashlib.sha256
    ).hexdigest()

# Usage
params = {
    'end': '2025-12-31T23:59:59Z',
    'bg': '000000',
    'color': 'ffffff'
}

signature = generate_signature(params, 'your-secret-key')
url = f"/timer?end={params['end']}&bg={params['bg']}&color={params['color']}&sig={signature}"
```

**Go:**

```go
package main

import (
    "crypto/hmac"
    "crypto/sha256"
    "encoding/hex"
    "sort"
    "strings"
)

func generateSignature(params map[string]string, secretKey string) string {
    keys := make([]string, 0, len(params))
    for k := range params {
        keys = append(keys, k)
    }
    sort.Strings(keys)

    var parts []string
    for _, k := range keys {
        parts = append(parts, k+"="+params[k])
    }
    queryString := strings.Join(parts, "&")

    mac := hmac.New(sha256.New, []byte(secretKey))
    mac.Write([]byte(queryString))
    return hex.EncodeToString(mac.Sum(nil))
}
```

## Rate Limiting

Currently, there are no explicit rate limits. However, Cloudflare Workers have built-in rate limiting based on your plan:

- **Free Plan**: 100,000 requests/day
- **Paid Plan**: Higher limits based on subscription

## Caching

Responses are cached for 60 seconds. Cache key includes:

- All URL parameters
- Current minute (rounded down)

This ensures that requests within the same minute return the same cached GIF.

## Error Handling

All errors return a plain text response with an error message:

```
HTTP/1.1 400 Bad Request

Missing "end" param
```

## Best Practices

1. **Use HTTPS**: Always use HTTPS in production
2. **Cache Results**: Client-side caching is recommended for frequently accessed timers
3. **Handle Errors**: Always handle error responses appropriately
4. **Validate Dates**: Ensure dates are in the future and in valid ISO 8601 format
5. **Use Signatures**: Enable signature verification in production for security

## Support

For issues or questions, please open an issue in the repository.


