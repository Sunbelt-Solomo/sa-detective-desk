import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import Index from "./pages/Index";
import Cases from "./pages/Cases";
import CaseDetail from "./pages/CaseDetail";
import NewCase from "./pages/NewCase";
import Auth from "./pages/Auth";
import DiscordCallback from "./pages/DiscordCallback";
import Pending from "./pages/Pending";
import AdminPanel from "./pages/AdminPanel";
import PartyDetail from "./pages/PartyDetail";
import Informants from "./pages/Informants";
import InformantDetail from "./pages/InformantDetail";
import NotFound from "./pages/NotFound";
import Offline from "./pages/Offline";

const queryClient = new QueryClient();

// Set to true to redirect all users to the offline page
const SYSTEM_OFFLINE = false;

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AuthProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            {SYSTEM_OFFLINE ? (
              <Route path="*" element={<Offline />} />
            ) : (
              <>
                <Route path="/auth" element={<Auth />} />
                <Route path="/auth/discord/callback" element={<DiscordCallback />} />
                <Route path="/pending" element={<Pending />} />
                <Route path="/" element={<ProtectedRoute><Index /></ProtectedRoute>} />
                <Route path="/cases" element={<ProtectedRoute><Cases /></ProtectedRoute>} />
                <Route path="/cases/new" element={<ProtectedRoute><NewCase /></ProtectedRoute>} />
                <Route path="/cases/:id" element={<ProtectedRoute><CaseDetail /></ProtectedRoute>} />
                <Route path="/admin" element={<ProtectedRoute><AdminPanel /></ProtectedRoute>} />
                <Route path="/parties/:id" element={<ProtectedRoute><PartyDetail /></ProtectedRoute>} />
                <Route path="/informants" element={<ProtectedRoute><Informants /></ProtectedRoute>} />
                <Route path="/informants/:id" element={<ProtectedRoute><InformantDetail /></ProtectedRoute>} />
                <Route path="*" element={<NotFound />} />
              </>
            )}
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
