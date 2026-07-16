
<!-- BEGIN:antigravity-rules -->
# Never Hardcode Model Names
When initializing AI clients (like Gemini), never hardcode model names (e.g. gemini-1.5-pro) directly in the code. Always read the model name from a centralized configuration or environment variable (e.g. GEMINI_MODEL=gemini-1.5-flash). This ensures future upgrades require changing only one line instead of editing multiple files.
<!-- END:antigravity-rules -->

