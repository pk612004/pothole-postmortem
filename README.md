# Pothole Postmortem

Everyone finds potholes. This finds what killed the road.

Most road apps answer "where is the pothole?". Pothole Postmortem starts from a photo and works backwards: evidence, suspects, likely cause, and a repair that treats the cause. Filling the hole without treating the cause is why many potholes come back.

## What it does

1. **Examiner (AI):** marks visible evidence on the photo and names suspects.
2. **Defence (AI):** looks at the same photo, argues the other side and can strike out evidence.
3. **Judge (plain code):** each kind of evidence may support only certain causes. Confidence is capped at 60, 75 or 85% by how many kinds of evidence hold up. Weak or tied cases stay "Undetermined".
4. **3D road:** a cut-away road replays how the cause works, what happens if it is only patched, and what happens if the cause is fixed.
5. **Case file:** checks to confirm the cause on site, and a report to copy.

## Run it

Needs Node.js 20 or newer. There is nothing to install.

1. Copy `.env.example` to `.env` and paste your Gemini API key after `GEMINI_API_KEY=`.
2. Run `npm start` and open http://localhost:3000
3. Run `npm test` for the tests.

The tests cover the judge's rules, the API (with Gemini mocked), the local server's file rules, and a visitor's walk through the page in headless Chrome or Edge. The page test is skipped when no browser is found; set `CHROME_PATH` to point at one.

Without a key, the eight sample cases still work and uploads show a message.

## Models

The API tries `gemini-3.8-flash`, then `gemini-3.5-flash`, then `gemini-3.5-flash-lite`, moving on when a model is missing, overloaded, out of quota or too slow. All of it fits in Vercel's 60 second limit. Set `GEMINI_MODEL` to try another model first. Thinking is set to low: with full thinking a photo took 40 to 90 seconds under load.

The lite model answers in seconds but finds less evidence, so more of its cases end "Undetermined".

## Deploy on Vercel

Import the repository, keep the default settings, and add `GEMINI_API_KEY` under Environment Variables. The key is used only on the server. The request limit in the API is basic, so set a usage limit on the key too.

## Built with

Three.js, plain JavaScript and CSS, one Node.js function, and the Gemini API for reading photos.

## Limits

- A photo can suggest a cause, never prove one.
- The 3D model explains a cause. It is not measured from the photo.
- The sample readings were prepared with AI and have not been checked on site. We have no accuracy figure yet.
- Water can hide the bottom of a hole, and distant photos often end as "Undetermined".

## What is new and what existed before

- **Existed before:** the sample photos. They come from VeloCity-Scan 3D, a capstone project at Thapar Institute by Parth Garg, Parth Sondhi, Shrey Bhatnagar, Prakash Kumar and Sahibjot Singh, and are used with the team's permission. The MIT licence covers the code, not these photos.
- **New for this hackathon:** the whole application, including the rules, prompts, API, 3D scene and interface.

Number plates and people in the sample photos are blurred.

## Reference

Paige-Green, Maharaj and Komba, *Potholes: Technical guide to their causes, identification and repair*, CSIR, South Africa.
