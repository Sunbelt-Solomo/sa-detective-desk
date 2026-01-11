import { useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

export function useGlobalSearch() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Check for Cmd+K (Mac) or Ctrl+K (Windows/Linux)
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        
        // Navigate to cases page with focus flag
        if (location.pathname !== '/cases') {
          navigate('/cases', { state: { focusSearch: true } });
        } else {
          // Already on cases page, just focus the input
          const searchInput = document.querySelector<HTMLInputElement>('[data-search-input]');
          searchInput?.focus();
          searchInput?.select();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate, location.pathname]);
}
