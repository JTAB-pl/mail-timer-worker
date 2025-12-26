# Quick Start Guide

## Szybki start w 5 minut

### 1. Instalacja

```bash
npm install
```

### 2. Uruchomienie lokalnie

```bash
npm run dev
```

Aplikacja będzie dostępna pod adresem `http://localhost:8787`

### 3. Pierwsze żądanie

Otwórz w przeglądarce:
```
http://localhost:8787/timer?end=2025-12-31T23:59:59Z
```

Powinieneś zobaczyć animowany GIF z odliczaniem czasu!

### 4. (Opcjonalnie) Zabezpieczenie

#### Lokalnie

Utwórz plik `.dev.vars`:
```bash
echo "SECRET_KEY=moj-sekretny-klucz" > .dev.vars
```

#### Wygeneruj podpis

```bash
node generate-signature.js "end=2025-12-31T23:59:59Z&bg=000000&color=ffffff"
```

Użyj wygenerowanego URL z parametrem `sig`.

### 5. Deployment

```bash
# Ustaw sekretny klucz (opcjonalnie)
wrangler secret put SECRET_KEY

# Wdróż
npm run deploy
```

## Przykłady użycia

### Podstawowy timer
```
/timer?end=2025-12-31T23:59:59Z
```

### Timer z kolorami
```
/timer?end=2025-12-31T23:59:59Z&bg=000000&color=00ff00
```

### Timer 2x większy
```
/timer?end=2025-12-31T23:59:59Z&scale=2.0
```

### Timer z przezroczystym tłem
```
/timer?end=2025-12-31T23:59:59Z&bg=ffffff&transparent=true
```

## Troubleshooting

**Problem**: Nie widzę obrazu
- Sprawdź czy endpoint zwraca `200 OK`
- Sprawdź czy data jest w przyszłości
- Sprawdź logi w konsoli

**Problem**: Błąd "Invalid signature"
- Upewnij się, że używasz tego samego `SECRET_KEY`
- Użyj skryptu `generate-signature.js` do generowania podpisu

**Problem**: Czarny prostokąt
- Sprawdź czy czcionka się ładuje (sprawdź logi)
- Spróbuj z innymi kolorami

## Więcej informacji

- Pełna dokumentacja: [README.md](./README.pl.md)
- Dokumentacja API: [API.md](./API.md)


