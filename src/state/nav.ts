import { createContext, useContext } from 'react';
export const NavContext = createContext<any>(null);
export const useNav = () => useContext(NavContext);
