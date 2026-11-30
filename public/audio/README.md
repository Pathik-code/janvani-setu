# Pre-recorded Audio Prompts (`/audio/{lang}/{key}.mp3`)

JanVani Setu automatically checks for pre-recorded MP3 files before falling back to browser `speechSynthesis`:

```text
public/audio/{lang}/{key}.mp3
```

### Supported Language Folders (`{lang}`)
- `hi` (Hindi)
- `bho` (Bhojpuri)
- `mai` (Maithili)
- `or` (Odia)
- `ta` (Tamil)
- `kn` (Kannada)

### Prompt Keys (`{key}`)
- `greeting` — Played when tapping a language button on Step 1
- `ask_problem` — "Apni samasya boliye."
- `ask_route` — "Kagaz ka form hai ya online?"
- `noise_retry` — "Shor zyada hai. Phone paas rakhkar phir boliye."
- `otp_prompt` — "OTP aap khud bhariye."
- `confirm_ask` — "Sahi hai?"

If an MP3 is not present, the app seamlessly speaks the native-script prompt using `speechSynthesis` (falling back to `hi-IN` + visible on-screen text when a regional voice isn't installed on the device).
