# Bundle suara Gadis

File di `gadis/` dibuat dengan edge-tts menggunakan `id-ID-GadisNeural`, kecepatan `-15%`, dan pitch `+0Hz`. Ini adalah suara sintetis AI, bukan rekaman manusia dalam proyek.

Generator: `scripts/generate_speech.py`. Sumber: `server/src/data/question.json` dan `shared/narration.json`. Manifest: `client/src/game/audio/gadis-manifest.json`.

Jalankan `npm run speech:generate` untuk menambah/memperbarui audio dan `npm run speech:check` untuk validasi. Petunjuk pemasangan Python/edge-tts ada di README utama. File MP3 dan manifest harus ikut disimpan ke Git. Runtime game hanya memuat MP3 dari server game sendiri dan tidak menghubungi layanan TTS.

edge-tts: https://github.com/rany2/edge-tts
