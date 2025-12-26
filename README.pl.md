# Timer GIF Generator

Generator animowanych GIF-ów z odliczaniem czasu wstecz, działający na Cloudflare Workers. Projekt wykorzystuje TypeScript, Satori (do renderowania SVG), Resvg (do konwersji SVG na obrazy) i gifenc (do tworzenia animowanych GIF-ów).

## 📚 Dokumentacja

- **[Quick Start Guide](./QUICKSTART.md)** - Szybki start w 5 minut
- **[API Documentation](./API.md)** - Szczegółowa dokumentacja API
- **[CPU Optimization Guide](./OPTIMIZATION.md)** - Przewodnik optymalizacji wykorzystania CPU
- **[README (English)](./README.md)** - Documentation in English
- **[README (Polish)](./README.pl.md)** - Pełna dokumentacja projektu (ten plik)

## 🚀 Funkcje

- ⏱️ **Odliczanie czasu wstecz** - Generuje animowany GIF pokazujący pozostały czas do określonej daty
- 🎨 **Konfigurowalne kolory** - Dostosuj kolory tła, tekstu i etykiet
- 🔍 **Skalowanie** - Zmień rozmiar obrazu za pomocą parametru `scale`
- 🔒 **Zabezpieczenie podpisem** - Opcjonalna weryfikacja HMAC-SHA256 dla bezpieczeństwa
- 🌈 **Przezroczyste tło** - Opcjonalne przezroczyste tło dla GIF-a
- ⚡ **Wysoka wydajność** - Cache'owanie wyników i optymalizacja renderowania

## 📋 Wymagania

- Node.js 18+
- npm lub yarn
- Konto Cloudflare (dla deploymentu)

## 🛠️ Instalacja

```bash
# Sklonuj repozytorium
git clone <repo-url>
cd my-timer

# Zainstaluj zależności
npm install

# Uruchom lokalnie
npm run dev
```

## 🔧 Konfiguracja

### Zmienne środowiskowe

#### Lokalny development

Utwórz plik `.dev.vars` w głównym katalogu projektu:

```bash
SECRET_KEY=twoj-sekretny-klucz-tutaj
```

#### Production (Cloudflare Workers)

Ustaw sekretny klucz za pomocą Wrangler CLI:

```bash
wrangler secret put SECRET_KEY
```

**Uwaga:** Jeśli `SECRET_KEY` nie jest ustawiony, endpoint działa bez weryfikacji podpisu (backward compatible).

## 📖 API Reference

### Endpoint

```
GET /timer
```

### Parametry URL

| Parametr      | Wymagany     | Domyślna wartość | Opis                                                            |
| ------------- | ------------ | ---------------- | --------------------------------------------------------------- |
| `end`         | ✅ Tak       | -                | Data docelowa w formacie ISO 8601 (np. `2025-12-31T23:59:59Z`)  |
| `bg`          | ❌ Nie       | `ffffff`         | Kolor tła w formacie hex bez `#`                                |
| `color`       | ❌ Nie       | `000000`         | Kolor tekstu w formacie hex bez `#`                             |
| `labelColor`  | ❌ Nie       | `666666`         | Kolor etykiet w formacie hex bez `#`                            |
| `scale`       | ❌ Nie       | `1.0`            | Skala obrazu (zakres: 0.1 - 5.0)                                |
| `transparent` | ❌ Nie       | `false`          | Przezroczyste tło (`true` lub `1`)                              |
| `sig`         | ⚠️ Warunkowo | -                | Podpis HMAC-SHA256 (wymagany jeśli `SECRET_KEY` jest ustawiony) |

### Przykłady użycia

#### Podstawowy przykład

```
/timer?end=2025-12-31T23:59:59Z
```

#### Z kolorami

```
/timer?end=2025-12-31T23:59:59Z&bg=000000&color=ffffff&labelColor=cccccc
```

#### Z skalowaniem

```
/timer?end=2025-12-31T23:59:59Z&scale=2.0
```

#### Z przezroczystym tłem

```
/timer?end=2025-12-31T23:59:59Z&bg=ffffff&transparent=true
```

#### Z optymalizacją CPU (mniej klatek, niższe DPI)

```
/timer?end=2025-12-31T23:59:59Z&frames=60&dpi=72&interval=2
```

#### Maksymalna optymalizacja CPU

```
/timer?end=2025-12-31T23:59:59Z&frames=30&dpi=72&interval=5
```

#### Z zabezpieczeniem (gdy SECRET_KEY jest ustawiony)

```bash
# Najpierw wygeneruj podpis
node generate-signature.js "end=2025-12-31T23:59:59Z&bg=ffffff&color=000000"

# Użyj wygenerowanego URL
/timer?end=2025-12-31T23:59:59Z&bg=ffffff&color=000000&sig=abc123def456...
```

## 🔐 Zabezpieczenie

Projekt wykorzystuje HMAC-SHA256 do weryfikacji autentyczności żądań. Mechanizm działa tylko gdy zmienna środowiskowa `SECRET_KEY` jest ustawiona.

### Jak działa weryfikacja podpisu

1. **Generowanie podpisu**: Wszystkie parametry URL (oprócz `sig`) są sortowane alfabetycznie i łączone w string
2. **Obliczanie HMAC**: Używając `SECRET_KEY`, obliczany jest HMAC-SHA256 z parametrów
3. **Weryfikacja**: Podpis w parametrze `sig` jest porównywany z obliczonym podpisem

### Generowanie podpisu

Użyj dołączonego skryptu pomocniczego:

```bash
# Podstawowe użycie
node generate-signature.js "end=2025-12-31T23:59:59Z&bg=ffffff&color=000000"

# Z własnym kluczem (dla testów)
SECRET_KEY=test-key node generate-signature.js "end=2025-12-31T23:59:59Z&bg=ffffff"
```

Skrypt wygeneruje:

- Posortowane parametry
- Podpis HMAC-SHA256
- Pełny URL z parametrem `sig`

### Implementacja w innych językach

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

## 🏗️ Architektura

### Komponenty

1. **Satori** - Renderuje JSX-like markup do SVG
2. **Resvg** - Konwertuje SVG na obrazy RGBA (używając WebAssembly)
3. **gifenc** - Tworzy animowane GIF-y z klatek obrazów
4. **Cloudflare Workers** - Hostuje aplikację na edge

### Proces generowania GIF-a

1. **Parsowanie parametrów** - Wyciąganie daty docelowej, kolorów i innych opcji z URL
2. **Weryfikacja podpisu** - Jeśli `SECRET_KEY` jest ustawiony, weryfikacja HMAC
3. **Ładowanie czcionki** - Pobieranie czcionki Roboto Bold (z cache)
4. **Generowanie klatek** - Dla każdej sekundy:
   - Obliczenie pozostałego czasu
   - Renderowanie SVG przez Satori
   - Konwersja SVG na obraz RGBA przez Resvg
   - Kwantyzacja kolorów do palety GIF
   - Dodanie klatki do GIF-a
5. **Cache'owanie** - Zapisanie wygenerowanego GIF-a w cache Cloudflare

### Optymalizacje

- **Cache czcionki** - Czcionka jest ładowana raz i przechowywana w `globalThis`
- **Cache GIF-ów** - Wygenerowane GIF-y są cache'owane na 60 sekund
- **Paleta kolorów** - Używa małej palety (4 główne kolory + kolory pośrednie dla antialiasing)
- **Kwantyzacja** - Prosta kwantyzacja kolorów zamiast pełnego algorytmu (szybsze)

## 📦 Deployment

### Lokalny development

```bash
npm run dev
```

Aplikacja będzie dostępna pod adresem `http://localhost:8787`

### Production (Cloudflare Workers)

```bash
# Wdróż do Cloudflare
npm run deploy

# Lub użyj Wrangler bezpośrednio
wrangler deploy
```

### Ustawienie sekretnego klucza w produkcji

```bash
wrangler secret put SECRET_KEY
# Wprowadź swój sekretny klucz gdy zostaniesz o to poproszony
```

## 🧪 Testowanie

```bash
# Uruchom testy
npm test

# Test z przykładowym żądaniem
curl "http://localhost:8787/timer?end=2025-12-31T23:59:59Z&bg=000000&color=ffffff"
```

## 📝 Konfiguracja

### Stałe konfiguracyjne

W pliku `src/index.ts`:

```typescript
const IMAGE_WIDTH = 500;        // Domyślna szerokość obrazu
const IMAGE_HEIGHT = 120;       // Domyślna wysokość obrazu
const FRAMES_TO_GENERATE = 120; // Domyślna liczba klatek
const CACHE_TTL = 60;           // Czas życia cache w sekundach
const DEFAULT_DPI = 96;         // Domyślne DPI (niższe = szybsze)
const MAX_FRAMES = 300;         // Maksymalna liczba klatek (zapobiega nadużyciom)
const MIN_FRAMES = 10;           // Minimalna liczba klatek
```

**Uwaga:** Domyślne wartości są zoptymalizowane pod kątem wydajności CPU. Możesz je zmienić, ale pamiętaj o limitach Cloudflare Workers (50ms CPU time na żądanie).

### Etykiety czasowe

Domyślnie używane są polskie etykiety:

- `DNI` - Dni
- `GODZINY` - Godziny
- `MINUTY` - Minuty
- `SEKUNDY` - Sekundy

Możesz je zmienić w funkcji `createMarkup()` w pliku `src/index.ts` (linia ~370).

## 📊 Format danych

### Format daty

Data docelowa musi być w formacie ISO 8601:

- `2025-12-31T23:59:59Z` (UTC)
- `2025-12-31T23:59:59+01:00` (z offsetem czasowym)

### Format kolorów

Kolory są podawane jako wartości hex **bez** znaku `#`:

- `ffffff` - biały
- `000000` - czarny
- `ff0000` - czerwony
- `00ff00` - zielony
- `0000ff` - niebieski

### Format skali

Skala jest liczbą zmiennoprzecinkową:

- `0.5` - obraz 2x mniejszy (250x60px)
- `1.0` - domyślny rozmiar (500x120px)
- `2.0` - obraz 2x większy (1000x240px)
- Maksymalna wartość: `5.0`
- Minimalna wartość: `0.1`

## 🐛 Troubleshooting

### Problem: Czarny prostokąt zamiast obrazu

**Rozwiązanie**: Sprawdź czy czcionka się poprawnie ładuje. W logach powinieneś zobaczyć informację o załadowaniu czcionki.

### Problem: Błąd "Invalid signature"

**Rozwiązanie**:

1. Upewnij się, że używasz tego samego `SECRET_KEY` do generowania podpisu
2. Sprawdź czy wszystkie parametry są uwzględnione w podpisie (oprócz `sig`)
3. Upewnij się, że parametry są w tej samej kolejności (skrypt automatycznie je sortuje)

### Problem: GIF się zapętla

**Rozwiązanie**: Upewnij się, że używasz `repeat: 0` w konstruktorze `GIFEncoder` (już zaimplementowane).

### Problem: Słaba jakość czcionki

**Rozwiązanie**:

- Zwiększ `dpi` w opcjach Resvg (domyślnie 144)
- Zwiększ `scale` w URL (np. `scale=2.0`)

## 📄 Licencja

[Określ licencję]

## 🤝 Wsparcie

W razie problemów lub pytań, utwórz issue w repozytorium.

## 📚 Szczegółowa dokumentacja API

### Endpoint: GET /timer

Generuje animowany GIF z odliczaniem czasu wstecz.

#### Parametry zapytania

##### `end` (wymagany)

- **Typ**: String (ISO 8601)
- **Przykład**: `2025-12-31T23:59:59Z`
- **Opis**: Data i czas docelowy, do którego odliczamy

##### `bg` (opcjonalny)

- **Typ**: String (hex bez #)
- **Domyślna wartość**: `ffffff`
- **Przykład**: `000000`, `ff0000`
- **Opis**: Kolor tła w formacie hex

##### `color` (opcjonalny)

- **Typ**: String (hex bez #)
- **Domyślna wartość**: `000000`
- **Przykład**: `ffffff`, `00ff00`
- **Opis**: Kolor głównego tekstu (liczby)

##### `labelColor` (opcjonalny)

- **Typ**: String (hex bez #)
- **Domyślna wartość**: `666666`
- **Przykład**: `999999`, `cccccc`
- **Opis**: Kolor etykiet (DNI, GODZINY, MINUTY, SEKUNDY)

##### `scale` (opcjonalny)

- **Typ**: Number (float)
- **Domyślna wartość**: `1.0`
- **Zakres**: `0.1` - `5.0`
- **Przykład**: `0.5`, `1.5`, `2.0`
- **Opis**: Mnożnik rozmiaru obrazu

##### `transparent` (opcjonalny)

- **Typ**: String/Boolean
- **Domyślna wartość**: `false`
- **Przykład**: `true`, `1`, `false`, `0`
- **Opis**: Czy tło ma być przezroczyste

##### `frames` (opcjonalny)

- **Typ**: Number (integer)
- **Domyślna wartość**: `120`
- **Zakres**: `10` - `300`
- **Przykład**: `60`, `120`, `240`
- **Opis**: Liczba klatek do wygenerowania. Mniej klatek = mniejsze zużycie CPU

##### `interval` (opcjonalny)

- **Typ**: Number (integer)
- **Domyślna wartość**: `1`
- **Zakres**: `1` - `60`
- **Przykład**: `1`, `2`, `5`
- **Opis**: Generuj klatkę co N sekund. `interval=2` oznacza klatkę co 2 sekundy (mniej klatek = mniejsze zużycie CPU)

##### `dpi` (opcjonalny)

- **Typ**: Number (integer)
- **Domyślna wartość**: `96` (auto-adjustuje się dla scale < 1.0)
- **Zakres**: `72` - `300`
- **Przykład**: `72`, `96`, `144`
- **Opis**: Rozdzielczość renderowania. Niższe DPI = szybsze generowanie, wyższe DPI = lepsza jakość

##### `sig` (warunkowo wymagany)

- **Typ**: String (hex)
- **Wymagany**: Tylko gdy `SECRET_KEY` jest ustawiony
- **Opis**: Podpis HMAC-SHA256 dla weryfikacji autentyczności

#### Odpowiedzi

##### Sukces (200 OK)

- **Content-Type**: `image/gif`
- **Body**: Plik GIF z animacją
- **Cache-Control**: `public, max-age=60`

##### Błędy

| Kod   | Opis                                                                 |
| ----- | -------------------------------------------------------------------- |
| `400` | Brak wymaganego parametru `end`                                      |
| `403` | Nieprawidłowy lub brakujący podpis (gdy `SECRET_KEY` jest ustawiony) |
| `404` | Nieprawidłowa ścieżka (tylko `/timer` jest obsługiwane)              |
| `500` | Błąd serwera podczas generowania GIF-a                               |

#### Przykłady odpowiedzi

**Sukces:**

```
HTTP/1.1 200 OK
Content-Type: image/gif
Cache-Control: public, max-age=60

[binarne dane GIF]
```

**Błąd - brak parametru:**

```
HTTP/1.1 400 Bad Request

Missing "end" param
```

**Błąd - nieprawidłowy podpis:**

```
HTTP/1.1 403 Forbidden

Invalid signature
```

## 🎯 Przykłady użycia

### Podstawowe przykłady

#### 1. Prosty timer

```bash
curl "https://your-worker.workers.dev/timer?end=2025-12-31T23:59:59Z" -o timer.gif
```

#### 2. Timer z niestandardowymi kolorami

```bash
curl "https://your-worker.workers.dev/timer?end=2025-12-31T23:59:59Z&bg=000000&color=00ff00&labelColor=888888" -o timer-green.gif
```

#### 3. Timer w większym rozmiarze

```bash
curl "https://your-worker.workers.dev/timer?end=2025-12-31T23:59:59Z&scale=2.0" -o timer-large.gif
```

#### 4. Timer z przezroczystym tłem

```bash
curl "https://your-worker.workers.dev/timer?end=2025-12-31T23:59:59Z&bg=ffffff&transparent=true" -o timer-transparent.gif
```

### Użycie z zabezpieczeniem

#### Krok 1: Wygeneruj podpis

```bash
node generate-signature.js "end=2025-12-31T23:59:59Z&bg=000000&color=ffffff&scale=1.5"
```

**Wynik:**

```
Parameters: bg=000000&color=ffffff&end=2025-12-31T23:59:59Z&scale=1.5
Signature: a1b2c3d4e5f6...

Full URL:
/timer?end=2025-12-31T23:59:59Z&bg=000000&color=ffffff&scale=1.5&sig=a1b2c3d4e5f6...
```

#### Krok 2: Użyj wygenerowanego URL

```bash
curl "https://your-worker.workers.dev/timer?end=2025-12-31T23:59:59Z&bg=000000&color=ffffff&scale=1.5&sig=a1b2c3d4e5f6..." -o timer.gif
```

### Użycie w HTML

```html
<!-- Podstawowy timer -->
<img src="https://your-worker.workers.dev/timer?end=2025-12-31T23:59:59Z" alt="Timer" />

<!-- Timer z przezroczystym tłem -->
<img src="https://your-worker.workers.dev/timer?end=2025-12-31T23:59:59Z&bg=ffffff&transparent=true" alt="Timer" />

<!-- Timer z niestandardowymi kolorami -->
<img src="https://your-worker.workers.dev/timer?end=2025-12-31T23:59:59Z&bg=1a1a1a&color=00ff00&labelColor=888888" alt="Timer" />
```

### Użycie w JavaScript

```javascript
// Podstawowe użycie
const timerUrl = 'https://your-worker.workers.dev/timer?end=2025-12-31T23:59:59Z';
const img = document.createElement('img');
img.src = timerUrl;
document.body.appendChild(img);

// Z zabezpieczeniem (wymaga funkcji generującej podpis)
async function generateTimerUrl(params) {
	const signature = await generateSignature(params, 'your-secret-key');
	const queryString = new URLSearchParams({ ...params, sig: signature }).toString();
	return `https://your-worker.workers.dev/timer?${queryString}`;
}

// Użycie
const url = await generateTimerUrl({
	end: '2025-12-31T23:59:59Z',
	bg: '000000',
	color: 'ffffff',
	scale: '1.5',
});
```

## 🔧 Konfiguracja zaawansowana

### Zmiana domyślnych wartości

Edytuj stałe w `src/index.ts`:

```typescript
const IMAGE_WIDTH = 500; // Zmień domyślną szerokość
const IMAGE_HEIGHT = 120; // Zmień domyślną wysokość
const FRAMES_TO_GENERATE = 120; // Zmień liczbę klatek
const CACHE_TTL = 60; // Zmień czas życia cache
```

### Zmiana czcionki

Aby użyć innej czcionki, zmodyfikuj funkcję `loadFont()` w `src/index.ts`:

```typescript
async function loadFont(): Promise<ArrayBuffer> {
	// Zmień URL na inną czcionkę TTF
	const fontUrl = 'https://cdn.jsdelivr.net/gh/googlefonts/inter@main/fonts/ttf/Inter-Bold.ttf';
	// ... reszta kodu
}
```

Pamiętaj też o zmianie nazwy czcionki w `createMarkup()`:

```typescript
fontFamily: 'Inter', // zamiast 'Roboto'
```

### Zmiana etykiet

Edytuj funkcję `createMarkup()` w `src/index.ts`:

```typescript
children: [
  createTimeBlock(d, 'DAYS', styles, ...),    // zamiast 'DNI'
  createTimeBlock(h, 'HOURS', styles, ...),   // zamiast 'GODZINY'
  createTimeBlock(m, 'MINUTES', styles, ...),  // zamiast 'MINUTY'
  createTimeBlock(s, 'SECONDS', styles, ...),  // zamiast 'SEKUNDY'
]
```

## 🏗️ Struktura projektu

```
my-timer/
├── src/
│   ├── index.ts              # Główny kod aplikacji
│   └── types.d.ts            # Definicje typów TypeScript
├── test/
│   ├── index.spec.ts         # Testy jednostkowe
│   └── tsconfig.json         # Konfiguracja TypeScript dla testów
├── generate-signature.js     # Skrypt pomocniczy do generowania podpisów
├── package.json              # Zależności i skrypty npm
├── tsconfig.json             # Konfiguracja TypeScript
├── vitest.config.mts         # Konfiguracja Vitest
├── wrangler.jsonc            # Konfiguracja Cloudflare Workers
├── worker-configuration.d.ts # Typy Cloudflare Workers (auto-generowane)
└── README.md                 # Ta dokumentacja
```

## 🔍 Debugowanie

### Włączanie logów

Dodaj `console.log()` w odpowiednich miejscach w `src/index.ts`:

```typescript
// Przykład: logowanie parametrów
console.log('Request params:', {
	end: endTimeParam,
	bg: bgHex,
	color: textHex,
	scale: scale,
});
```

### Sprawdzanie cache

Cache jest automatycznie logowane:

```
Cache Hit
```

### Weryfikacja podpisu

Jeśli weryfikacja podpisu nie działa, sprawdź:

1. Czy `SECRET_KEY` jest ustawiony w środowisku
2. Czy parametry są w tej samej kolejności (skrypt automatycznie je sortuje)
3. Czy nie ma dodatkowych spacji lub znaków specjalnych w parametrach

## 📊 Wydajność

### Optymalizacje

1. **Cache czcionki** - Czcionka jest ładowana raz i przechowywana w pamięci
2. **Cache GIF-ów** - Wygenerowane GIF-y są cache'owane na 60 sekund
3. **Mała paleta kolorów** - Używa tylko niezbędnych kolorów + kolory pośrednie dla antialiasing
4. **Prosta kwantyzacja** - Szybka kwantyzacja kolorów zamiast pełnego algorytmu
5. **Kontrola liczby klatek** - Parametr `frames` pozwala zmniejszyć liczbę generowanych klatek
6. **Interwał generowania** - Parametr `interval` pozwala generować klatki co N sekund zamiast co sekundę
7. **Dynamiczne DPI** - Domyślnie niższe DPI (96 zamiast 144) dla lepszej wydajności CPU
8. **Auto-adjust DPI** - Dla scale < 1.0 automatycznie zmniejsza DPI proporcjonalnie

### Limity Cloudflare Workers

- **CPU Time**: 50ms na żądanie (darmowy plan)
- **Memory**: 128 MB
- **Request Size**: 100 MB
- **Response Size**: 100 MB

### Rekomendacje

- **Dla lepszej wydajności CPU:**
  - Użyj `frames=60` zamiast domyślnych 120 klatek
  - Użyj `interval=2` lub `interval=5` dla dłuższych timerów
  - Użyj `dpi=72` dla szybkiego generowania (kosztem jakości)
  - Kombinacja: `frames=30&interval=5&dpi=72` dla maksymalnej wydajności

- **Dla lepszej jakości:**
  - Użyj `dpi=144` lub `dpi=200` dla lepszej jakości czcionek
  - Użyj `interval=1` dla płynniejszej animacji
  - Użyj większej liczby klatek dla dłuższych timerów

- **Ogólne:**
  - Dla większej liczby klatek (>120), rozważ zmniejszenie rozdzielczości lub użycie większego cache
  - Użyj `scale` zamiast generowania większych obrazów od razu
  - Cache'owanie działa najlepiej dla popularnych kombinacji parametrów
  - Mniejsze scale automatycznie zmniejsza DPI dla lepszej wydajności

## 🔄 Changelog

### v1.0.0

- ✅ Podstawowa funkcjonalność generowania timer GIF-ów
- ✅ Obsługa kolorów, skalowania i przezroczystości
- ✅ Mechanizm weryfikacji podpisu HMAC-SHA256
- ✅ Cache'owanie dla wydajności
- ✅ TypeScript z pełnym typowaniem
- ✅ Obsługa antialiasing dla lepszej jakości czcionek
- ✅ Skrypt pomocniczy do generowania podpisów
