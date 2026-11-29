import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './Components/Navbar/Navbar';
import './legacy/signup.css'; // keep here: the old Signup stylesheet loaded at this point
import Signup from './Components/Signup/Signup';
import './legacy/login.css'; // keep here: the old Login stylesheet loaded at this point
import Login from './Components/Login/Login';
import HowWork from './Components/Welcome/Pages/How-Work-Page/HowWork';
import Profile from './UserProfile/Profile/Profile';
import { AuthProvider } from './Components/Context/AuthProvider';
import Categories from './Categories/Categories';
import PopupForm from './Categories/PopopForm';
import SelfLearn from './Pages/SelfLearnign/SelfLearn';
import WebResponses from './Pages/ChatBot/Queries/Results/Web/WebResponses';
import Gemini from './Pages/ChatBot/Queries/Results/Ai/Gemini';
import Result from './Pages/ChatBot/Queries/Results/Result';
import Videos from './Pages/ChatBot/Queries/Results/Video/Videos';
import './legacy/books.css'; // keep here: the old Books stylesheet loaded at this point
import Books from './Pages/Books/Books';
import GitHubProfile from './Pages/Socials/GitHub/GitHubProfile';
import './legacy/findmate.css'; // keep here: the old Find Mate stylesheet loaded at this point
import ChatRoom from '../src/Categories/ChatRoom';
import Compare from './Components/Welcome/Pages/Working-Features/Compare/Compare';
import './legacy/projects-leaderboard.css'; // keep here: replaces stylesheets that loaded at this point
import './legacy/landing-faq.css'; // keep here: the old FAQ stylesheet loaded at this point
import useSmoothScroll from './useSmoothScroll';
import Feedback from './Components/Welcome/Feedback/Feedback';
import CoverLetterGenerator from './Pages/CoverLetter/CoverLetterGenerator';
import Community from './Pages/Community/Community';
import './legacy/watson.css'; // keep here: the old Watson bot stylesheet loaded at this point
import ServerError from './Pages/ServerError/ServerError';
import LaunchHero from './Components/Welcome/Pages/Launch-Hero/LaunchHero';
import Landing from './Components/Welcome/Landing/Landing';
import SiteFooter from './Components/Welcome/Landing/SiteFooter';
import Launchpad from './Pages/Launchpad/Launchpad';
import Squads from './Pages/Squads/Squads';
import Leaderboard from './Pages/Leaderboard/Leaderboard';

function App() {
  return (
    <Router>
      <AuthProvider>
        <Navbar />
        <Routes>
          <Route path="/pacifics-path" element={
            <>
              <LaunchHero />
              <Landing />
            </>
          } />
          <Route path="/launchpad" element={<Launchpad />} />
          <Route path="/squads" element={<Squads />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="/selfLearn" element={<SelfLearn />} />
          <Route path="/self-learn/response" element={<Result />} />
          <Route path="/self-learn/response/Videos" element={<Videos />} />
          <Route path="/read-books" element={<Books />} />
          <Route path="/github-profile" element={<GitHubProfile />} />
          <Route path="/chat/:topic" element={<ChatRoom />} />
          <Route path="/Compare" element={<Compare />} />
          <Route path="/feedback" element={<Feedback />} />
          <Route path="/cover-letter" element={<CoverLetterGenerator />} />
          <Route path="/join-community" element={<Community />} />

          {/* Retired pages: old links land on the feature that replaced them. */}
          <Route path="/projects" element={<Navigate to="/launchpad" replace />} />
          <Route path="/git-mate" element={<Navigate to="/squads" replace />} />
          <Route path="/learderboard" element={<Navigate to="/leaderboard" replace />} />
          <Route path="/watson-bot" element={<Navigate to="/launchpad" replace />} />
        </Routes>
        <SiteFooter />
      </AuthProvider>
    </Router>
    
    // <ServerError />
  );
}

export default App;
