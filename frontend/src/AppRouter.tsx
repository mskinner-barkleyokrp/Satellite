import React from "react";
import { BrowserRouter, Routes, Route } from "react-router";
import { App } from "./App";

export function AppRouter() {
  return (
    <BrowserRouter>
        <Routes>
          <Route path="/" element={<App />} />
        </Routes>
    </BrowserRouter>
  );
}