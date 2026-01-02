import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";

// Pages
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import NotFound from "./pages/NotFound";
import ArticleView from "./pages/ArticleView";

// Journalist Pages
import MyArticles from "./pages/journalist/MyArticles";
import ArticleEditor from "./pages/journalist/ArticleEditor";
import EditArticle from "./pages/journalist/EditArticle";

// Editor Pages
import ReviewQueue from "./pages/editor/ReviewQueue";


// Admin Pages
import UserManagement from "./pages/admin/UserManagement";
import AdminSettings from "./pages/admin/AdminSettings";

// Shared Pages
import AuditLogs from "./pages/shared/AuditLogs";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<Index />} />
            <Route path="/article/:id" element={<ArticleView />} />
            <Route path="/auth" element={<Auth />} />
            
            {/* Dashboard - All authenticated users */}
            <Route path="/dashboard" element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            } />
            
            {/* Journalist Routes */}
            <Route path="/dashboard/articles" element={
              <ProtectedRoute allowedRoles={['journalist']}>
                <MyArticles />
              </ProtectedRoute>
            } />
            <Route path="/dashboard/articles/new" element={
              <ProtectedRoute allowedRoles={['journalist']}>
                <ArticleEditor />
              </ProtectedRoute>
            } />
            <Route path="/dashboard/articles/:id/edit" element={
              <ProtectedRoute allowedRoles={['journalist']}>
                <EditArticle />
              </ProtectedRoute>
            } />
            
            {/* Editor Routes */}
            <Route path="/dashboard/review" element={
              <ProtectedRoute allowedRoles={['editor']}>
                <ReviewQueue />
              </ProtectedRoute>
            } />
            
            {/* Admin Routes */}
            <Route path="/dashboard/users" element={
              <ProtectedRoute allowedRoles={['administrator']}>
                <UserManagement />
              </ProtectedRoute>
            } />
            <Route path="/dashboard/settings" element={
              <ProtectedRoute allowedRoles={['administrator']}>
                <AdminSettings />
              </ProtectedRoute>
            } />
            
            {/* Shared Routes (Editor + Admin) */}
            <Route path="/dashboard/audit" element={
              <ProtectedRoute allowedRoles={['editor', 'administrator']}>
                <AuditLogs />
              </ProtectedRoute>
            } />
            
            {/* Catch-all */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;