# CPU Optimization Guide

## Przegląd

Cloudflare Workers mają limit **50ms CPU time** na żądanie w darmowym planie. Generowanie animowanych GIF-ów może być kosztowne pod względem CPU, szczególnie przy dużej liczbie klatek i wysokiej rozdzielczości.

## Strategie optymalizacji

### 1. Zmniejszenie liczby klatek (`frames`)

**Parametr:** `frames`  
**Domyślna wartość:** `120`  
**Zakres:** `10` - `300`

Mniej klatek = mniej renderowania = mniejsze zużycie CPU.

**Przykłady:**

```bash
# Domyślnie: 120 klatek
/timer?end=2025-12-31T23:59:59Z

# Optymalizacja: 60 klatek (50% mniej CPU)
/timer?end=2025-12-31T23:59:59Z&frames=60

# Maksymalna optymalizacja: 30 klatek (75% mniej CPU)
/timer?end=2025-12-31T23:59:59Z&frames=30
```

**Rekomendacja:** 
- Dla krótkich timerów (< 2 minuty): `frames=30-60`
- Dla średnich timerów (2-10 minut): `frames=60-120`
- Dla długich timerów (> 10 minut): `frames=120-240`

### 2. Zwiększenie interwału (`interval`)

**Parametr:** `interval`  
**Domyślna wartość:** `1` (co sekundę)  
**Zakres:** `1` - `60`

Generowanie klatek co N sekund zamiast co sekundę znacząco zmniejsza liczbę operacji renderowania.

**Przykłady:**

```bash
# Domyślnie: klatka co sekundę (120 klatek = 120 sekund)
/timer?end=2025-12-31T23:59:59Z

# Optymalizacja: klatka co 2 sekundy (60 klatek = 120 sekund)
/timer?end=2025-12-31T23:59:59Z&interval=2

# Maksymalna optymalizacja: klatka co 5 sekund (24 klatki = 120 sekund)
/timer?end=2025-12-31T23:59:59Z&interval=5
```

**Rekomendacja:**
- Dla szybkich timerów (< 1 minuta): `interval=1`
- Dla średnich timerów (1-5 minut): `interval=2-3`
- Dla długich timerów (> 5 minut): `interval=5-10`

### 3. Zmniejszenie DPI (`dpi`)

**Parametr:** `dpi`  
**Domyślna wartość:** `96` (auto-adjustuje się dla scale < 1.0)  
**Zakres:** `72` - `300`

Niższe DPI = szybsze renderowanie, ale niższa jakość czcionek.

**Przykłady:**

```bash
# Domyślnie: DPI 96
/timer?end=2025-12-31T23:59:59Z

# Optymalizacja: DPI 72 (szybsze, ale niższa jakość)
/timer?end=2025-12-31T23:59:59Z&dpi=72

# Wysoka jakość: DPI 144 (wolniejsze, ale lepsza jakość)
/timer?end=2025-12-31T23:59:59Z&dpi=144
```

**Rekomendacja:**
- Dla szybkiego generowania: `dpi=72`
- Dla balansu: `dpi=96` (domyślne)
- Dla wysokiej jakości: `dpi=144-200`

### 4. Zmniejszenie skali (`scale`)

**Parametr:** `scale`  
**Domyślna wartość:** `1.0`  
**Zakres:** `0.1` - `5.0`

Mniejsze obrazy = szybsze renderowanie. Dla `scale < 1.0`, DPI jest automatycznie zmniejszane proporcjonalnie.

**Przykłady:**

```bash
# Domyślnie: 500x120px
/timer?end=2025-12-31T23:59:59Z

# Optymalizacja: 250x60px (4x mniej pikseli)
/timer?end=2025-12-31T23:59:59Z&scale=0.5

# Bardzo małe: 100x24px (25x mniej pikseli)
/timer?end=2025-12-31T23:59:59Z&scale=0.2
```

**Rekomendacja:**
- Dla oszczędności CPU: `scale=0.5-0.7`
- Dla standardowego użycia: `scale=1.0`
- Dla wysokiej jakości: `scale=1.5-2.0`

## Kombinacje optymalizacji

### Maksymalna wydajność CPU

Najszybsze generowanie przy akceptowalnej jakości:

```bash
/timer?end=2025-12-31T23:59:59Z&frames=30&interval=5&dpi=72&scale=0.7
```

**Szacowane zużycie CPU:** ~15-20ms (wolne od limitu 50ms)

### Balans wydajność/jakość

Dobre połączenie szybkości i jakości:

```bash
/timer?end=2025-12-31T23:59:59Z&frames=60&interval=2&dpi=96&scale=1.0
```

**Szacowane zużycie CPU:** ~25-35ms

### Wysoka jakość

Najlepsza jakość, ale wolniejsze:

```bash
/timer?end=2025-12-31T23:59:59Z&frames=120&interval=1&dpi=144&scale=1.5
```

**Szacowane zużycie CPU:** ~40-50ms (blisko limitu)

## Metryki wydajności

### Wpływ parametrów na CPU

| Parametr | Zmiana | Wpływ na CPU | Wpływ na jakość |
|----------|--------|--------------|-----------------|
| `frames` | -50% | -50% | -10% (mniej płynna animacja) |
| `interval` | x2 | -50% | -20% (mniej płynna animacja) |
| `dpi` | -25% | -30% | -15% (gorsza jakość czcionek) |
| `scale` | -50% | -75% | -30% (mniejszy obraz) |

### Przykładowe scenariusze

#### Scenariusz 1: Timer na 30 sekund
```
Parametry: frames=30, interval=1, dpi=96, scale=1.0
Szacowane CPU: ~8-12ms ✅
```

#### Scenariusz 2: Timer na 2 minuty
```
Parametry: frames=60, interval=2, dpi=72, scale=0.8
Szacowane CPU: ~15-20ms ✅
```

#### Scenariusz 3: Timer na 10 minut
```
Parametry: frames=120, interval=5, dpi=96, scale=1.0
Szacowane CPU: ~25-30ms ✅
```

#### Scenariusz 4: Timer na 1 godzinę (bez optymalizacji)
```
Parametry: frames=120, interval=1, dpi=144, scale=1.0
Szacowane CPU: ~45-55ms ⚠️ (blisko limitu)
```

#### Scenariusz 5: Timer na 1 godzinę (z optymalizacją)
```
Parametry: frames=60, interval=10, dpi=72, scale=0.8
Szacowane CPU: ~18-25ms ✅
```

## Monitorowanie

### Sprawdzanie zużycia CPU

W Cloudflare Dashboard możesz monitorować:
- Średnie CPU time per request
- Procent żądań przekraczających limit
- Cache hit rate

### Ostrzeżenia

Jeśli widzisz błędy `CPU time limit exceeded`:
1. Zmniejsz `frames` o 50%
2. Zwiększ `interval` do 2-5
3. Zmniejsz `dpi` do 72
4. Zmniejsz `scale` do 0.7-0.8

## Best Practices

1. **Używaj cache** - Cache działa najlepiej dla popularnych kombinacji parametrów
2. **Testuj lokalnie** - Użyj `wrangler dev` do testowania przed deploymentem
3. **Monitoruj metryki** - Sprawdzaj CPU time w Cloudflare Dashboard
4. **Dostosuj do użycia** - Różne scenariusze wymagają różnych optymalizacji
5. **Kompromis jakość/wydajność** - Znajdź balans odpowiedni dla Twojego przypadku użycia

## Przykłady użycia

### Embed w stronie (mały, szybki)
```html
<img src="/timer?end=2025-12-31T23:59:59Z&frames=30&interval=2&dpi=72&scale=0.7" />
```

### Banner (średni, balans)
```html
<img src="/timer?end=2025-12-31T23:59:59Z&frames=60&interval=1&dpi=96&scale=1.0" />
```

### Wysokiej jakości (duży, wolniejszy)
```html
<img src="/timer?end=2025-12-31T23:59:59Z&frames=120&interval=1&dpi=144&scale=1.5" />
```

