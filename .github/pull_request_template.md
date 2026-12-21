## Ringkasan Perubahan
- [ ] Jelaskan tujuan perubahan dan dampak terhadap fitur/keamanan

## Checklist Kualitas & Keamanan (Standar POS UMKM)
- [ ] `npm run typecheck` lolos tanpa error
- [ ] `npm test` (Vitest) lolos 100%
- [ ] `npm run build` dan `cd functions && npm run build` lolos
- [ ] Tidak ada API key / credential / PIN plaintext yang ikut ter-commit
- [ ] Jika menyentuh Firestore/Storage, rules telah lolos `firebase deploy --only firestore:rules,storage --dry-run`
