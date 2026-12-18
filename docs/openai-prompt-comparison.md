# OpenAI prompt comparison

The OpenAI prompt set is identified by the version shown in Settings. The current version is exported as OPENAI_PROMPT_VERSION in tauri-app/src/openai-prompts.js. Increment it whenever prompt text or schemas change. Gemini and other providers continue to use their existing prompts.

For a blinded comparison, use identical synthetic or properly de-identified session records, treatment context, platform settings and clinician instructions. Record the model ID, reasoning effort, processing tier, prompt version and elapsed time separately from the note. Randomize and relabel the outputs before clinician review. Keep the key separate until scoring is complete.

Score factual support, intervention detection, diagnostic support, medical necessity, redundancy, terminology, editing time and omissions. Compare total time to an approved note and API cost. Test multiple records and repeat some runs. Avoid storing patient identifiers or API credentials in evaluation logs.

The OpenAI core SOAP, treatment-plan and several focused tasks use strict JSON schemas. Combined support-field generation retains JSON mode and the existing dynamic field instructions. Review all generated clinical content before transfer to an EHR.
