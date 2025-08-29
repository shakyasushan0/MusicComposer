# 🎵 MusicComposer

A web-based **Music Composer** application built with **React** and **Vite**.  
This project allows you to experiment with composing music while providing a fast development environment powered by Vite, with built-in support for linting and live reloading.  

It also includes a Python utility script (`load_dataset.py`) for handling datasets, making it extendable for AI/ML or music data analysis.

---

## 🚀 Features

- ⚡ **Frontend:** React + Vite with Hot Module Replacement (HMR).  
- ✅ **Linting:** ESLint for clean and consistent code.  
- 🐍 **Python Support:** Utility script (`load_dataset.py`) for dataset handling.  
- 🎼 **Music-Focused:** Foundation for experimenting with music datasets and composition logic.  

---

## 🌐 Live Demo

Try the app here 👉 [MusicComposer on Vercel](https://music-composer-nine.vercel.app/)

---

## 📂 Project Structure

```
.
├── public/                # Static assets (icons, images)
├── src/                   # React source code (components, pages, etc.)
├── index.html             # App entry point
├── load_dataset.py        # Python utility for dataset handling
├── package.json           # JS dependencies & npm scripts
├── vite.config.js         # Vite configuration
├── eslint.config.js       # ESLint configuration
└── README.md              # Project documentation
```

---

## 🛠️ Installation & Setup

### Prerequisites

- [Node.js](https://nodejs.org/) (v20 or newer recommended)  
- [npm](https://www.npmjs.com/) (comes with Node.js)  
- (Optional) [Python 3.12+](https://www.python.org/) for running `load_dataset.py`  

### Clone the Repository

```bash
git clone https://github.com/shakyasushan0/MusicComposer.git
cd MusicComposer
```

### Install Dependencies

```bash
npm install
```

### Run Development Server

```bash
npm run dev
```

👉 Open your browser at: `http://localhost:5173/`  

---

## 📜 Scripts

| Command                 | Description                                    |
|-------------------------|------------------------------------------------|
| `npm run dev`           | Start local development server with HMR        |
| `npm run build`         | Build the app for production                   |
| `npm run lint`          | Run ESLint for code quality check              |
| `python load_dataset.py`| (Optional) Run dataset preprocessing script    |

---



---

## 🚀 Deployment

This project is deployed on **Vercel**:  
👉 [https://music-composer-nine.vercel.app/](https://music-composer-nine.vercel.app/)  


---


