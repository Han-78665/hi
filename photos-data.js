/* =========================================================================
   PHOTOS-DATA.JS
   -------------------------------------------------------------------------
   This is the ONLY file you need to touch to add a new memory.

   HOW TO ADD A NEW PHOTO:
     1. Drop your image into  assets/photos/   (jpg, png, or webp all work)
     2. Duplicate one of the objects in the PHOTOS array below
     3. Change "src" to your new filename, update the caption/year/month
     4. Save — the gallery rebuilds itself automatically, no other code
        needs to change.

   FIELDS:
     src       - filename inside assets/photos/ (required)
     caption   - short handwritten-style note under the photo (optional,
                 leave as "" if you don't want a caption)
     year      - four digit year, used by the year filter (required)
     month     - full month name, used by the month filter (required)
     favorite  - true/false — true makes it also appear in the
                 "Favorites" section
   ========================================================================= */

const PHOTOS = [
  {
    src: "assets/photos/memory-01.jpg",
    caption: "the light on the porch that whole summer",
    year: "2021",
    month: "July",
    favorite: true
  },
  {
    src: "assets/photos/memory-02.jpg",
    caption: "she laughed at something off-camera",
    year: "2021",
    month: "September",
    favorite: false
  },
  {
    src: "assets/photos/memory-03.jpg",
    caption: "the drive home, windows down",
    year: "2022",
    month: "March",
    favorite: true
  },
  {
    src: "assets/photos/memory-04.jpg",
    caption: "first snow, second cup of coffee",
    year: "2022",
    month: "December",
    favorite: false
  },
  {
    src: "assets/photos/memory-05.jpg",
    caption: "an ordinary Tuesday, somehow",
    year: "2023",
    month: "May",
    favorite: false
  },
  {
    src: "assets/photos/memory-06.jpg",
    caption: "the field behind the old house",
    year: "2023",
    month: "August",
    favorite: true
  },
  {
    src: "assets/photos/memory-07.jpg",
    caption: "we stayed until the tide came in",
    year: "2024",
    month: "June",
    favorite: false
  },
  {
    src: "assets/photos/memory-08.jpg",
    caption: "quiet morning, nowhere to be",
    year: "2024",
    month: "October",
    favorite: true
  }
];
