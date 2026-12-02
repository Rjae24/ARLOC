import { useState, useEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { HiChevronDown, HiChevronRight } from 'react-icons/hi2';

export default function SidebarGroup({ group, collapsed, onNavigate }) {
  const location = useLocation();
  const Icon = group.icon;

  const isDirect = Boolean(group.to);
  const directPath = group.to;

  const isAnyChildActive = !isDirect && group.items?.some(
    (item) => location.pathname === item.to || location.pathname.startsWith(`${item.to}/`)
  );

  const isDirectActive = isDirect && (
    location.pathname === directPath || (directPath !== '/dashboard' && location.pathname.startsWith(`${directPath}/`))
  );

  const [isOpen, setIsOpen] = useState(isAnyChildActive);
  const [isFlyoutOpen, setIsFlyoutOpen] = useState(false);
  const [isFlyoutPinned, setIsFlyoutPinned] = useState(false);

  const groupRef = useRef(null);
  const leaveTimeoutRef = useRef(null);

  useEffect(() => {
    if (isAnyChildActive) {
      setIsOpen(true);
    }
  }, [location.pathname, isAnyChildActive]);

  useEffect(() => {
    setIsFlyoutOpen(false);
    setIsFlyoutPinned(false);
  }, [location.pathname, collapsed]);

  useEffect(() => {
    if (!collapsed || !isFlyoutOpen) return;

    function handleClickOutside(e) {
      if (groupRef.current && !groupRef.current.contains(e.target)) {
        setIsFlyoutOpen(false);
        setIsFlyoutPinned(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [collapsed, isFlyoutOpen]);

  useEffect(() => {
    return () => {
      if (leaveTimeoutRef.current) clearTimeout(leaveTimeoutRef.current);
    };
  }, []);

  function handleMouseEnter() {
    if (!collapsed) return;
    if (leaveTimeoutRef.current) {
      clearTimeout(leaveTimeoutRef.current);
      leaveTimeoutRef.current = null;
    }
    setIsFlyoutOpen(true);
  }

  function handleMouseLeave() {
    if (!collapsed || isFlyoutPinned) return;
    leaveTimeoutRef.current = setTimeout(() => {
      setIsFlyoutOpen(false);
    }, 150);
  }

  if (isDirect) {
    return (
      <div
        className={`sidebar-group ${isDirectActive ? 'sidebar-group--active' : ''} ${
          collapsed ? 'sidebar-group--collapsed' : ''
        }`}
      >
        <NavLink
          to={directPath}
          onClick={() => onNavigate?.()}
          className={`sidebar-group__btn ${isDirectActive ? 'sidebar-group__btn--has-active' : ''}`}
          title={group.label}
        >
          <span className="sidebar-group__icon-box">
            <Icon className="sidebar-group__icon" />
          </span>
          {!collapsed && (
            <span className="sidebar-group__label">{group.label}</span>
          )}
        </NavLink>
      </div>
    );
  }

  return (
    <div
      ref={groupRef}
      className={`sidebar-group ${isAnyChildActive ? 'sidebar-group--active' : ''} ${
        collapsed ? 'sidebar-group--collapsed' : ''
      }`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <button
        type="button"
        className={`sidebar-group__btn ${isOpen && !collapsed ? 'sidebar-group__btn--open' : ''} ${
          isAnyChildActive ? 'sidebar-group__btn--has-active' : ''
        }`}
        onClick={() => {
          if (!collapsed) {
            setIsOpen(!isOpen);
          } else {
            const next = !isFlyoutOpen || !isFlyoutPinned;
            setIsFlyoutOpen(next);
            setIsFlyoutPinned(next);
          }
        }}
        aria-expanded={collapsed ? isFlyoutOpen : isOpen}
        title={group.label}
      >
        <span className="sidebar-group__icon-box">
          <Icon className="sidebar-group__icon" />
        </span>

        {!collapsed && (
          <>
            <span className="sidebar-group__label">{group.label}</span>
            <HiChevronDown
              className={`sidebar-group__arrow ${isOpen ? 'sidebar-group__arrow--rotated' : ''}`}
            />
          </>
        )}
      </button>

      {!collapsed && isOpen && (
        <div className="sidebar-tree">
          <div className="sidebar-tree__branch">
            {group.items?.map((item) => (
              <div key={item.to} className="sidebar-tree__item">
                <NavLink
                  to={item.to}
                  onClick={() => onNavigate?.()}
                  className={({ isActive }) =>
                    `sidebar-tree__link ${isActive ? 'sidebar-tree__link--active' : ''}`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className="sidebar-tree__link-text">{item.label}</span>
                      {isActive && <HiChevronRight className="sidebar-tree__link-arrow" />}
                    </>
                  )}
                </NavLink>
              </div>
            ))}
          </div>
        </div>
      )}

      {collapsed && isFlyoutOpen && (
        <div className="sidebar-flyout">
          <div className="sidebar-flyout__header">
            <span className="sidebar-flyout__title">{group.label}</span>
          </div>

          <div className="sidebar-tree sidebar-tree--flyout">
            <div className="sidebar-tree__branch">
              {group.items?.map((item) => (
                <div key={item.to} className="sidebar-tree__item">
                  <NavLink
                    to={item.to}
                    onClick={() => {
                      setIsFlyoutOpen(false);
                      setIsFlyoutPinned(false);
                      onNavigate?.();
                    }}
                    className={({ isActive }) =>
                      `sidebar-tree__link ${isActive ? 'sidebar-tree__link--active' : ''}`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className="sidebar-tree__link-text">{item.label}</span>
                        {isActive && <HiChevronRight className="sidebar-tree__link-arrow" />}
                      </>
                    )}
                  </NavLink>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
