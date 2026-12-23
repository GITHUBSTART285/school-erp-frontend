
export const uiConfig = {
  theme: {
    defaultTheme: "light",
    enableSystemTheme: true,
    storageKey: "school-erp-theme",
  },

  layout: {
    sidebarCollapsible: "icon",
    defaultSidebarState: "expanded",
    contentWidth: "full",
  },

  preferences: {
    allowThemeCustomization: true,
    allowLayoutCustomization: true,
  },
} as const;
