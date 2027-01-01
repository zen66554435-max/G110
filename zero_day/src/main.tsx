import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import SnowEffect from "./components/SnowEffect";
import "./styles/global.css";
import "./styles/name-frames-static.css";
import "./styles/store-premium-cosmetics.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
      <SnowEffect />
    </BrowserRouter>
  </React.StrictMode>
);