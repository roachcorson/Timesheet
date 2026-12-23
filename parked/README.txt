Parked features (not loaded by the app)

voice.js - voice fill (mic beside NAME on both forms). Removed in cache v25.
To bring it back:
1. Move parked/voice.js to the main folder.
2. In index.html and expenses.html, add this just before the tour.js script tag:
   <script src="voice.js?v=5"></script>
3. In sw.js, add "./voice.js?v=5" to the cached file list and bump the cache name.
