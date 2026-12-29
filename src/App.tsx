
import { BrowserRouter, Routes, Route } from "react-router-dom";

import HomePage from "./features/home/pages/HomePage";
import WorksPage from "./features/works/pages/WorksPage";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/trabajos" element={<WorksPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
