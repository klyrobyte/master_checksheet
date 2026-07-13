import { AuthProvider } from './context/AuthContext';
import { PageActionsProvider } from './context/PageActionsContext';
import AppRouter from './routes/AppRouter';

export default function App() {
  return (
    <AuthProvider>
      <PageActionsProvider>
        <AppRouter />
      </PageActionsProvider>
    </AuthProvider>
  );
}
