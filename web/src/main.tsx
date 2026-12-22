import { createRoot } from "react-dom/client";
import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router";
import "@fontsource/onest/400.css";
import "@fontsource/onest/700.css";
import "@fontsource/unbounded/700.css";
import "@fontsource/press-start-2p/400.css";
import "./styles/tokens.css";
import "./styles/app.css";
import "./styles/motion.css";
import "./styles/ideas.css";
import { I18n, useI18n } from "./i18n/index.tsx";
import { refresh } from "./net/session.ts";
import { startTilt } from "./fx/motion.tsx";
import { Sky } from "./fx/Winter.tsx";
import { Account } from "./ui/Account.tsx";
import { Page } from "./ui/index.tsx";
import { Art } from "./pages/Art.tsx";
import { Hub } from "./pages/Hub.tsx";
import { Join, Judge } from "./pages/Join.tsx";
import { Landing } from "./pages/Landing.tsx";
import { NewRoom } from "./pages/NewRoom.tsx";
import { Passport } from "./pages/Passport.tsx";
import { RoomPages } from "./pages/Room.tsx";
import { Screen } from "./pages/Screen.tsx";
import { Solo } from "./pages/Solo.tsx";
function Top() {
  const { pathname } = useLocation();
  // Braces matter: scrollTo returns a promise in new browsers.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}
function NotFound() {
  const { t } = useI18n();
  return (
    <Page className="narrow stack">
      <h1 className="headline">{t("notFound")}</h1>
    </Page>
  );
}
void refresh();
startTilt();
createRoot(document.getElementById("root")!).render(
  <I18n>
    <BrowserRouter>
      <Account>
        <Top />
        <Sky />
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/join/:pin?" element={<Join />} />
          <Route path="/judge/:pin" element={<Judge />} />
          <Route path="/play" element={<Hub />} />
          <Route path="/room/new" element={<NewRoom />} />
          <Route path="/room/:pin/:view?" element={<RoomPages />} />
          <Route path="/screen/:pin" element={<Screen />} />
          <Route path="/solo" element={<Solo />} />
          <Route path="/passport/:id" element={<Passport />} />
          <Route path="/art/:id" element={<Art />} />
          <Route path="/index.html" element={<Navigate to="/" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Account>
    </BrowserRouter>
  </I18n>,
);
