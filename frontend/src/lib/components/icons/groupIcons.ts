// The 16 group icons, drawn for this app. Each value is SVG path data on a 24 by 24 grid.
// The names are the same as in internal/library/styles.go.
export const groupIcons = {
  folder: 'M3 6h6l2 2.5h10V19H3z',
  book: 'M12 6C9.5 4.5 6.5 4.5 3 5v13c3.5-.5 6.5-.5 9 1 2.5-1.5 5.5-1.5 9-1V5c-3.5-.5-6.5-.5-9 1zv13',
  notebook: 'M6 3h13v18H6zM4 7h4M4 12h4M4 17h4M11 8h5',
  pen: 'M4 20l1.5-5L16 4.5 19.5 8 9 18.500zM13.5 7l3.5 3.5',
  bookmark: 'M7 3h10v18l-5-4-5 4z',
  flag: 'M5 21V4M5 4h13l-3 4.5 3 4.500H5',
  star: 'M12 3.500l2.600 5.5 5.900.7-4.400 4.100 1.200 5.900L12 16.700l-5.300 3 1.200-5.900-4.400-4.100 5.900-.7z',
  heart: 'M12 20C6 15.5 3 12.5 3 9a4.5 4.5 0 0 1 9-1.500A4.5 4.5 0 0 1 21 9c0 3.5-3 6.5-9 11z',
  lightbulb: 'M9 17c0-3-3-4-3-8a6 6 0 0 1 12 0c0 4-3 5-3 8zM9.5 20h5',
  globe: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M3 12h18M12 3c-5 5-5 13 0 18 5-5 5-13 0-18',
  leaf: 'M5 19C4 9 10 4 20 4c0 10-5 16-15 15zM4 21l10-11',
  graduation: 'M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6',
  briefcase: 'M3 8h18v12H3zM9 8V4h6v4M3 13h18',
  home: 'M3 11l9-8 9 8M5 9.500V20h14V9.500M10 20v-6h4v6',
  chat: 'M3 4h18v13h-9l-5 4v-4H3z',
  archive: 'M3 4h18v5H3zM5 9v11h14V9M9 13h6',
} as const;
