# Shipfolio

**Stop watching tutorials. Ship proof.**

Shipfolio turns students into hireable builders. Pick the job you want, and an AI mentor designs one real project for it, splits it into 6 weekly missions, tracks your progress against your GitHub, and hands you a Proof Card recruiters can check for themselves.

> Shipfolio was originally built as **Educome**, a college project for the Google Gemini API Developer Competition 2024.

🔗 **Live:** [abhinavrajsrivastav.github.io/pacifics-path](https://abhinavrajsrivastav.github.io/pacifics-path)

## ✨ Features

| | Feature | What it does |
|---|---|---|
| 🚀 | **Launchpad** | Pick a dream role, get an original project designed for it (Gemini), and work through 6 weekly missions with XP, levels and streaks. |
| ✅ | **Proof of work** | Public GitHub activity verifies progress. Finish with a Proof Card, a resume bullet and a ready-to-post launch update. |
| 🧠 | **Project-aware mentor** | A chat mentor that knows your project, stack and current task. Ask about any mission with one click. |
| 👥 | **Campus Squads** | Teams of 2–4 students from the same college. Live progress, cheers, nudges and a shared feed. |
| 🏆 | **Leaderboard** | Opt-in rankings per college and across all colleges, based on tasks shipped, commits and streaks. |
| ✉️ | **Cover letters** | Written around your real project, with a check of which job requirements you can already prove. |
| 📚 | **Learn & explore** | AI answers with web and video sources, book search for your stack, GitHub profile search and comparison. |

## 🔧 Tech stack

- **Frontend:** React 18 (Create React App), React Router
- **Auth & data:** Firebase Authentication and Cloud Firestore
- **AI:** Google Gemini API
- **APIs:** GitHub REST API, Google Books, Google Custom Search, YouTube Data API
- **Hosting:** GitHub Pages

## 📂 Run it locally

1. Clone and install:
   ```bash
   git clone https://github.com/Abhinavrajsrivastav/pacifics-path.git
   cd pacifics-path
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your keys. At minimum, `REACT_APP_Gemini_Key` enables the AI features; without it the app falls back to demo content.
3. In the Firebase console, paste the rules from [`firestore.rules.example`](firestore.rules.example) into **Firestore → Rules** (they cover sprints, the leaderboard and squads).
4. Start the dev server:
   ```bash
   npm start
   ```

To deploy to GitHub Pages: `npm run deploy`.

## 📹 Demo

The original Educome walkthrough: [watch on YouTube](https://youtu.be/kfpB88EakSo?si=XV6xZ9pfsBWwjPwG)

## 🏆 History

- **2024:** Built as Educome and entered in the Google Gemini API Developer Competition 2024. Featured on [Product Hunt](https://www.producthunt.com/posts/educome).
- **2026:** Relaunched as Shipfolio, rebuilt around Build Sprints, Campus Squads and verified proof of work.

<details>
<summary>Screenshots of the original Educome (2024)</summary>

![Educome banner](https://github.com/user-attachments/assets/a2312105-a03a-4e84-b138-cf515e78bb34)
![image](https://github.com/user-attachments/assets/6f6ae949-ee06-4a1e-a6a9-1d2a9841e0b3)
![image](https://github.com/user-attachments/assets/b3aa3882-b10f-40d0-909d-f4cabbda4e6e)
![image](https://github.com/user-attachments/assets/1abadd77-14fa-4bbf-9689-ce946dc42214)
![image](https://github.com/user-attachments/assets/eb9f2822-ccf9-4e3d-82ca-c0d8f12187ba)
![image](https://github.com/user-attachments/assets/3af1f8a9-0396-4c6d-8b7e-3c890e55d057)

</details>

## 🧑‍💻 Author

**Abhinav Raj Srivastava**
[LinkedIn](https://www.linkedin.com/in/abhinav-raj-srivastava-599aaa1b2/) · [GitHub](https://github.com/Abhinavrajsrivastav) · [Portfolio](https://abhinav-raj.onrender.com/)

Feedback and ideas are welcome: [share feedback](https://forms.gle/JaN34JzzDWhtjAUv5) or [open an issue](https://github.com/Abhinavrajsrivastav/pacifics-path/issues).
