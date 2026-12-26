import React, { useRef, useState, useEffect } from 'react';
import { BookOpen, Trophy, Plus, LogOut, User as UserIcon, Settings, Layers } from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { logout } from '../store/authSlice';
import { apiSlice, useLogoutServerMutation } from '../store/apiSlice';
import { useTranslation } from 'react-i18next';
import { useCuteDialog } from '../context/useCuteDialog';
import NotificationBell from './NotificationBell';
import type { RootState } from '../store';
import './Navbar.css';

const isImageUrl = (value?: string | null): boolean =>
  Boolean(value && /^(https?:\/\/|\/|data:image\/)/i.test(value.trim()));

const NavLinks: React.FC = () => {
  const { t } = useTranslation();

  return (
    <>
      <NavLink to="/dashboard" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
        <BookOpen size={24} className="nav-icon" />
        <span>{t('nav.dashboard')}</span>
      </NavLink>
      <NavLink to="/library" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
        <Plus size={24} className="nav-icon" />
        <span>{t('nav.library')}</span>
      </NavLink>
      <NavLink to="/decks" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
        <Layers size={24} className="nav-icon" />
        <span>{t('nav.decks')}</span>
      </NavLink>
      <NavLink to="/stats" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
        <Trophy size={24} className="nav-icon" />
        <span>{t('nav.stats')}</span>
      </NavLink>
    </>
  );
};

const Navbar: React.FC = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated, refreshToken } = useSelector((state: RootState) => state.auth);
  const dispatch = useDispatch();
  const { t, i18n } = useTranslation();
  const { showConfirm } = useCuteDialog();
  const [logoutServer] = useLogoutServerMutation();
  const [showDropdown, setShowDropdown] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setAvatarLoadError(false);
  }, [user?.avatar]);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleLogout = () => {
    showConfirm(
      t('common.logout_confirm_title'),
      t('common.logout_confirm_msg'),
      async () => {
        try {
          await logoutServer({ refreshToken: refreshToken || undefined }).unwrap();
        } catch (err) {
          console.warn('Failed to logout on server, still logging out locally', err);
        } finally {
          dispatch(logout());
          dispatch(apiSlice.util.resetApiState());
          setShowDropdown(false);
        }
      }
    );
  };

  const renderAvatar = () => {
    if (isImageUrl(user?.avatar) && !avatarLoadError) {
      return (
        <img
          src={user?.avatar}
          alt={user?.fullName || 'Avatar'}
          onError={() => setAvatarLoadError(true)}
        />
      );
    }
    return user?.avatar && !isImageUrl(user.avatar) ? user.avatar : '🐰';
  };

  return (
    <>
      <nav className={`navbar ${isScrolled ? 'scrolled' : ''}`}>
        <div className="navbar-content">
          <button type="button" className="navbar-logo" onClick={() => navigate('/dashboard')} aria-label={t('nav.go_to_dashboard', 'Go to dashboard')}>
            <img src="/logo.png" alt="LexiNote Logo" className="logo-img" />
            <span>LexiNote</span>
          </button>
          
          {isAuthenticated && (
            <div className="navbar-links desktop-only">
              <NavLinks />
            </div>
          )}
          
          <div className="navbar-actions">
            {!isAuthenticated && (
              <div className="navbar-lang-switch" role="group" aria-label="Language switcher">
                <button
                  type="button"
                  className={`lang-pill-btn ${!i18n?.language?.startsWith('vi') ? 'active' : ''}`}
                  onClick={() => void i18n?.changeLanguage('en')}
                >
                  EN
                </button>
                <button
                  type="button"
                  className={`lang-pill-btn ${i18n?.language?.startsWith('vi') ? 'active' : ''}`}
                  onClick={() => void i18n?.changeLanguage('vi')}
                >
                  VI
                </button>
              </div>
            )}
            {isAuthenticated && <NotificationBell />}
            {isAuthenticated && (
               <div className="user-profile" ref={dropdownRef}>
                <button
                  type="button"
                  className="user-avatar-group clickable" 
                  onClick={() => setShowDropdown(!showDropdown)}
                  aria-expanded={showDropdown}
                  aria-haspopup="menu"
                >
                  <span className="user-name" style={{ maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user?.fullName}</span>
                  <div className="user-avatar">{renderAvatar()}</div>
                </button>
                
                {showDropdown && (
                  <div className="profile-dropdown" role="menu">
                    <div className="dropdown-header">
                      <p className="dropdown-name">{user?.fullName}</p>
                      <p className="dropdown-email">{user?.email}</p>
                    </div>
                    <div className="dropdown-divider"></div>
                    <button 
                      type="button"
                      role="menuitem"
                      className="dropdown-item" 
                      onClick={() => {
                        navigate('/profile');
                        setShowDropdown(false);
                      }}
                    >
                      <UserIcon size={16} /> {t('nav.profile')}
                    </button>
                    <button 
                      type="button"
                      role="menuitem"
                      className="dropdown-item" 
                      onClick={() => {
                        navigate('/settings');
                        setShowDropdown(false);
                      }}
                    >
                      <Settings size={16} /> {t('settings.title')}
                    </button>
                    <button 
                      type="button"
                      role="menuitem"
                      className="dropdown-item danger" 
                      onClick={handleLogout}
                    >
                      <LogOut size={16} /> {t('common.logout')}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </nav>

      {/* Mobile Bottom Nav */}
      {isAuthenticated && (
        <div className="mobile-bottom-nav">
          <NavLinks />
        </div>
      )}
    </>
  );
};

export default Navbar;
