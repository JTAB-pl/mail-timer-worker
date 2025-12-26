# Quick Start Guide

## Quick Start in 5 Minutes

### 1. Installation

```bash
npm install
```

### 2. Running Locally

```bash
npm run dev
```

The application will be available at `http://localhost:8787`

### 3. First Request

Open in your browser:
```
http://localhost:8787/timer?end=2025-12-31T23:59:59Z
```

You should see an animated GIF with the countdown!

### 4. (Optional) Security

#### Locally

Create a `.dev.vars` file:
```bash
echo "SECRET_KEY=my-secret-key" > .dev.vars
```

#### Generate Signature

```bash
node generate-signature.js "end=2025-12-31T23:59:59Z&bg=000000&color=ffffff"
```

Use the generated URL with the `sig` parameter.

### 5. Deployment

```bash
# Set secret key (optional)
wrangler secret put SECRET_KEY

# Deploy
npm run deploy
```

## Usage Examples

### Basic Timer
```
/timer?end=2025-12-31T23:59:59Z
```

### Timer with Colors
```
/timer?end=2025-12-31T23:59:59Z&bg=000000&color=00ff00
```

### Timer 2x Larger
```
/timer?end=2025-12-31T23:59:59Z&scale=2.0
```

### Timer with Transparent Background
```
/timer?end=2025-12-31T23:59:59Z&bg=ffffff&transparent=true
```

## Troubleshooting

**Problem**: I don't see the image
- Check if the endpoint returns `200 OK`
- Check if the date is in the future
- Check console logs

**Problem**: "Invalid signature" error
- Make sure you use the same `SECRET_KEY`
- Use the `generate-signature.js` script to generate the signature

**Problem**: Black rectangle
- Check if the font loads (check logs)
- Try different colors

## More Information

- Full Documentation: [README.md](./README.md)
- API Documentation: [API.md](./API.md)
