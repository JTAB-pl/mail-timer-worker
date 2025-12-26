# CPU Optimization Guide

## Overview

Cloudflare Workers have a limit of **50ms CPU time** per request on the free plan. Generating animated GIFs can be CPU-intensive, especially with a high number of frames and high resolution.

## Optimization Strategies

### 1. Reduce Frame Count (`frames`)

**Parameter:** `frames`  
**Default Value:** `120`  
**Range:** `10` - `300`

Fewer frames = less rendering = lower CPU usage.

**Examples:**

```bash
# Default: 120 frames
/timer?end=2025-12-31T23:59:59Z

# Optimization: 60 frames (50% less CPU)
/timer?end=2025-12-31T23:59:59Z&frames=60

# Maximum Optimization: 30 frames (75% less CPU)
/timer?end=2025-12-31T23:59:59Z&frames=30
```

**Recommendation:** 
- For short timers (< 2 minutes): `frames=30-60`
- For medium timers (2-10 minutes): `frames=60-120`
- For long timers (> 10 minutes): `frames=120-240`

### 2. Increase Interval (`interval`)

**Parameter:** `interval`  
**Default Value:** `1` (every second)  
**Range:** `1` - `60`

Generating frames every N seconds instead of every second significantly reduces the number of rendering operations.

**Examples:**

```bash
# Default: frame every second (120 frames = 120 seconds)
/timer?end=2025-12-31T23:59:59Z

# Optimization: frame every 2 seconds (60 frames = 120 seconds)
/timer?end=2025-12-31T23:59:59Z&interval=2

# Maximum Optimization: frame every 5 seconds (24 frames = 120 seconds)
/timer?end=2025-12-31T23:59:59Z&interval=5
```

**Recommendation:**
- For fast timers (< 1 minute): `interval=1`
- For medium timers (1-5 minutes): `interval=2-3`
- For long timers (> 5 minutes): `interval=5-10`

### 3. Reduce DPI (`dpi`)

**Parameter:** `dpi`  
**Default Value:** `96` (auto-adjusts for scale < 1.0)  
**Range:** `72` - `300`

Lower DPI = faster rendering, but lower font quality.

**Examples:**

```bash
# Default: DPI 96
/timer?end=2025-12-31T23:59:59Z

# Optimization: DPI 72 (faster, but lower quality)
/timer?end=2025-12-31T23:59:59Z&dpi=72

# High Quality: DPI 144 (slower, but better quality)
/timer?end=2025-12-31T23:59:59Z&dpi=144
```

**Recommendation:**
- For fast generation: `dpi=72`
- For balance: `dpi=96` (default)
- For high quality: `dpi=144-200`

### 4. Reduce Scale (`scale`)

**Parameter:** `scale`  
**Default Value:** `1.0`  
**Range:** `0.1` - `5.0`

Smaller images = faster rendering. For `scale < 1.0`, DPI is automatically reduced proportionally.

**Examples:**

```bash
# Default: 500x120px
/timer?end=2025-12-31T23:59:59Z

# Optimization: 250x60px (4x fewer pixels)
/timer?end=2025-12-31T23:59:59Z&scale=0.5

# Very Small: 100x24px (25x fewer pixels)
/timer?end=2025-12-31T23:59:59Z&scale=0.2
```

**Recommendation:**
- For CPU savings: `scale=0.5-0.7`
- For standard use: `scale=1.0`
- For high quality: `scale=1.5-2.0`

## Optimization Combinations

### Maximum CPU Performance

Fastest generation with acceptable quality:

```bash
/timer?end=2025-12-31T23:59:59Z&frames=30&interval=5&dpi=72&scale=0.7
```

**Estimated CPU usage:** ~15-20ms (well under the 50ms limit)

### Performance/Quality Balance

Good combination of speed and quality:

```bash
/timer?end=2025-12-31T23:59:59Z&frames=60&interval=2&dpi=96&scale=1.0
```

**Estimated CPU usage:** ~25-35ms

### High Quality

Best quality, but slower:

```bash
/timer?end=2025-12-31T23:59:59Z&frames=120&interval=1&dpi=144&scale=1.5
```

**Estimated CPU usage:** ~40-50ms (close to limit)

## Performance Metrics

### CPU Impact of Parameters

| Parameter | Change | CPU Impact | Quality Impact |
|-----------|--------|------------|----------------|
| `frames` | -50% | -50% | -10% (less smooth animation) |
| `interval` | x2 | -50% | -20% (less smooth animation) |
| `dpi` | -25% | -30% | -15% (worse font quality) |
| `scale` | -50% | -75% | -30% (smaller image) |

### Example Scenarios

#### Scenario 1: 30-Second Timer
```
Parameters: frames=30, interval=1, dpi=96, scale=1.0
Estimated CPU: ~8-12ms ✅
```

#### Scenario 2: 2-Minute Timer
```
Parameters: frames=60, interval=2, dpi=72, scale=0.8
Estimated CPU: ~15-20ms ✅
```

#### Scenario 3: 10-Minute Timer
```
Parameters: frames=120, interval=5, dpi=96, scale=1.0
Estimated CPU: ~25-30ms ✅
```

#### Scenario 4: 1-Hour Timer (No Optimization)
```
Parameters: frames=120, interval=1, dpi=144, scale=1.0
Estimated CPU: ~45-55ms ⚠️ (close to limit)
```

#### Scenario 5: 1-Hour Timer (With Optimization)
```
Parameters: frames=60, interval=10, dpi=72, scale=0.8
Estimated CPU: ~18-25ms ✅
```

## Monitoring

### Checking CPU Usage

In the Cloudflare Dashboard, you can monitor:
- Average CPU time per request
- Percentage of requests exceeding the limit
- Cache hit rate

### Warnings

If you see `CPU time limit exceeded` errors:
1. Reduce `frames` by 50%
2. Increase `interval` to 2-5
3. Reduce `dpi` to 72
4. Reduce `scale` to 0.7-0.8

## Best Practices

1. **Use Caching** - Cache works best for popular parameter combinations.
2. **Test Locally** - Use `wrangler dev` to test before deployment.
3. **Monitor Metrics** - Check CPU time in the Cloudflare Dashboard.
4. **Adjust to Usage** - Different scenarios require different optimizations.
5. **Quality/Performance Trade-off** - Find the right balance for your use case.

## Usage Examples

### Embedded in Page (Small, Fast)
```html
<img src="/timer?end=2025-12-31T23:59:59Z&frames=30&interval=2&dpi=72&scale=0.7" />
```

### Banner (Medium, Balanced)
```html
<img src="/timer?end=2025-12-31T23:59:59Z&frames=60&interval=1&dpi=96&scale=1.0" />
```

### High Quality (Large, Slower)
```html
<img src="/timer?end=2025-12-31T23:59:59Z&frames=120&interval=1&dpi=144&scale=1.5" />
```
