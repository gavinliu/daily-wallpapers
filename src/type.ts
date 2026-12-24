export type Wallpaper = {
  startdate: string;
  enddate: string;
  title: string;
  copyright: string;
  copyrightlink: string;
  url: string;
};

export type Image = Wallpaper & { blurhash: string };
