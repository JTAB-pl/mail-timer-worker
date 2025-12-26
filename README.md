# Timer GIF Generator

An animated countdown timer GIF generator running on Cloudflare Workers. The project uses TypeScript, Satori (for SVG rendering), Resvg (for SVG to image conversion), and gifenc (for creating animated GIFs).

## 📚 Documentation

- **[Quick Start Guide](./QUICKSTART.md)** - Get started in 5 minutes
- **[API Documentation](./API.md)** - Detailed API documentation
- **[CPU Optimization Guide](./OPTIMIZATION.md)** - Guide to optimizing CPU usage
- **[README (Polish)](./README.pl.md)** - Documentation in Polish

## 🚀 Features

- ⏱️ **Countdown Timer** - Generates an animated GIF showing the remaining time to a specific date
- 🎨 **Customizable Colors** - Adjust background, text, and label colors
- 🔍 **Scaling** - Change image size using the `scale` parameter
- 🔒 **Signature Protection** - Optional HMAC-SHA256 verification for security
- 🌈 **Transparent Background** - Optional transparent background for the GIF
- ⚡ **High Performance** - Result caching and rendering optimization

## 📋 Requirements

- Node.js 18+
- npm or yarn
- Cloudflare account (for deployment)

## 🛠️ Installation

```bash
# Clone the repository
git clone <repo-url>
cd my-timer

# Install dependencies
npm install

# Run locally
npm run dev
```

## 🔧 Configuration

### Environment Variables

#### Local Development

Create a `.dev.vars` file in the project's root directory:

```bash
SECRET_KEY=your-secret-key-here
```

#### Production (Cloudflare Workers)

Set the secret key using the Wrangler CLI:

```bash
wrangler secret put SECRET_KEY
```

**Note:** If `SECRET_KEY` is not set, the endpoint works without signature verification (backward compatible).

## 📖 API Reference

### Endpoint

```
GET /timer
```

### URL Parameters

| Parameter     | Required     | Default Value | Description                                                    |
| ------------- | ------------ | ------------- | -------------------------------------------------------------- |
| `end`         | ✅ Yes       | -             | Target date in ISO 8601 format (e.g., `2025-12-31T23:59:59Z`)   |
| `bg`          | ❌ No        | `ffffff`      | Background color in hex format without `#`                     |
| `color`       | ❌ No        | `000000`      | Text color in hex format without `#`                           |
| `labelColor`  | ❌ No        | `666666`      | Label color in hex format without `#`                          |
| `scale`       | ❌ No        | `1.0`         | Image scale (range: 0.1 - 5.0)                                 |
| `transparent` | ❌ No        | `false`       | Transparent background (`true` or `1`)                         |
| `sig`         | ⚠️ Conditional| -             | HMAC-SHA256 signature (required if `SECRET_KEY` is set)        |

### Usage Examples

#### Basic Example

```
/timer?end=2025-12-31T23:59:59Z
```

#### With Colors

```
/timer?end=2025-12-31T23:59:59Z&bg=000000&color=ffffff&labelColor=cccccc
```

#### With Scaling

```
/timer?end=2025-12-31T23:59:59Z&scale=2.0
```

#### With Transparent Background

```
/timer?end=2025-12-31T23:59:59Z&bg=ffffff&transparent=true
```

#### With CPU Optimization (fewer frames, lower DPI)

```
/timer?end=2025-12-31T23:59:59Z&frames=60&dpi=72&interval=2
```

#### Maximum CPU Optimization

```
/timer?end=2025-12-31T23:59:59Z&frames=30&dpi=72&interval=5
```

#### With Protection (when SECRET_KEY is set)

```bash
# First, generate a signature
node generate-signature.js "end=2025-12-31T23:59:59Z&bg=ffffff&color=000000"

# Use the generated URL
/timer?end=2025-12-31T23:59:59Z&bg=ffffff&color=000000&sig=abc123def456...
```

## 🔐 Security

The project uses HMAC-SHA256 to verify request authenticity. This mechanism only works when the `SECRET_KEY` environment variable is set.

### How Signature Verification Works

1. **Signature Generation**: All URL parameters (except `sig`) are sorted alphabetically and joined into a string.
2. **HMAC Calculation**: Using `SECRET_KEY`, an HMAC-SHA256 is calculated from the parameters.
3. **Verification**: The signature in the `sig` parameter is compared with the calculated signature.

### Generating a Signature

Use the included helper script:

```bash
# Basic usage
node generate-signature.js "end=2025-12-31T23:59:59Z&bg=ffffff&color=000000"

# With a custom key (for testing)
SECRET_KEY=test-key node generate-signature.js "end=2025-12-31T23:59:59Z&bg=ffffff"
```

The script will generate:

- Sorted parameters
- HMAC-SHA256 signature
- Full URL with the `sig` parameter

### Implementation in Other Languages

#### JavaScript/TypeScript

```typescript
import crypto from 'crypto';

function generateSignature(params: Record<string, string>, secretKey: string): string {
	const sorted = Object.entries(params)
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([key, value]) => `${key}=${value}`)
		.join('&');

	return crypto.createHmac('sha256', secretKey).update(sorted).digest('hex');
}
```

#### Python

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
```

#### Go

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

## 🏗️ Architecture

### Components

1. **Satori** - Renders JSX-like markup to SVG
2. **Resvg** - Converts SVG to RGBA images (using WebAssembly)
3. **gifenc** - Creates animated GIFs from image frames
4. **Cloudflare Workers** - Hosts the application on the edge

### GIF Generation Process

1. **Parameter Parsing** - Extract target date, colors, and other options from the URL.
2. **Signature Verification** - If `SECRET_KEY` is set, verify the HMAC.
3. **Font Loading** - Fetch the Roboto Bold font (from cache).
4. **Frame Generation** - For each second:
   - Calculate remaining time
   - Render SVG via Satori
   - Convert SVG to RGBA image via Resvg
   - Quantize colors to the GIF palette
   - Add frame to the GIF
5. **Caching** - Save the generated GIF to Cloudflare cache.

### Optimizations

- **Font Caching** - The font is loaded once and stored in `globalThis`.
- **GIF Caching** - Generated GIFs are cached for 60 seconds.
- **Color Palette** - Uses a small palette (4 main colors + intermediate colors for antialiasing).
- **Quantization** - Simple color quantization instead of a full algorithm (faster).

## 📦 Deployment

### Local Development

```bash
npm run dev
```

The application will be available at `http://localhost:8787`

### Production (Cloudflare Workers)

```bash
# Deploy to Cloudflare
npm run deploy

# Or use Wrangler directly
wrangler deploy
```

### Setting the Secret Key in Production

```bash
wrangler secret put SECRET_KEY
# Enter your secret key when prompted
```

## 🧪 Testing

```bash
# Run tests
npm test

# Test with an example request
curl "http://localhost:8787/timer?end=2025-12-31T23:59:59Z&bg=000000&color=ffffff"
```

## 📝 Configuration

### Configuration Constants

In `src/index.ts`:

```typescript
const IMAGE_WIDTH = 500;        // Default image width
const IMAGE_HEIGHT = 120;       // Default image height
const FRAMES_TO_GENERATE = 60;  // Default number of frames (optimized)
const CACHE_TTL = 60;           // Cache TTL in seconds
const DEFAULT_DPI = 96;         // Default DPI (lower = faster)
const MAX_FRAMES = 300;         // Maximum frames (prevents abuse)
const MIN_FRAMES = 10;          // Minimum frames
```

**Note:** Default values are optimized for CPU performance. You can change them, but keep in mind Cloudflare Workers' limits (50ms CPU time per request).

### Time Labels

By default, Polish labels are used:

- `DNI` - Days
- `GODZINY` - Hours
- `MINUTY` - Minutes
- `SEKUNDY` - Seconds

You can change them in the `createMarkup()` function in `src/index.ts` (around line 470).

## 📊 Data Format

### Date Format

The target date must be in ISO 8601 format:

- `2025-12-31T23:59:59Z` (UTC)
- `2025-12-31T23:59:59+01:00` (with time offset)

### Color Format

Colors are provided as hex values **without** the `#` sign:

- `ffffff` - white
- `000000` - black
- `ff0000` - red
- `00ff00` - green
- `0000ff` - blue

### Scale Format

Scale is a floating-point number:

- `0.5` - image 2x smaller (250x60px)
- `1.0` - default size (500x120px)
- `2.0` - image 2x larger (1000x240px)
- Maximum value: `5.0`
- Minimum value: `0.1`

## 🐛 Troubleshooting

### Problem: Black rectangle instead of an image

**Solution**: Check if the font is loading correctly. You should see font loading information in the logs.

### Problem: "Invalid signature" error

**Solution**:

1. Ensure you're using the same `SECRET_KEY` to generate the signature.
2. Check if all parameters are included in the signature (except `sig`).
3. Ensure parameters are in the same order (the script automatically sorts them).

### Problem: GIF loops

**Solution**: Ensure you're using `repeat: 0` in the `GIFEncoder` constructor (already implemented).

### Problem: Poor font quality

**Solution**:

- Increase `dpi` in Resvg options (default 96)
- Increase `scale` in the URL (e.g., `scale=2.0`)

## 📄 License

This project is licensed under the MIT License.

## 🤝 Support

In case of problems or questions, create an issue in the repository.

## 🔄 Changelog

### v1.0.0

- ✅ Core functionality for generating timer GIFs
- ✅ Support for colors, scaling, and transparency
- ✅ HMAC-SHA256 signature verification mechanism
- ✅ Caching for performance
- ✅ Full TypeScript typing
- ✅ Antialiasing support for better font quality
- ✅ Helper script for generating signatures
- ✅ CPU optimizations (caching, squared distance, reduced frames)
