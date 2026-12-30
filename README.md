# SwapShop

A photo editor that runs in the browser and can change the words in a picture. You pick the old text, type the new text, and SwapShop erases the old letters and draws yours in the closest font, size, color, angle and light. It is for anyone who needs to fix a sign, poster or graphic when the original file is gone.

**[Try it in your browser](https://2xdeveloper.github.io/swapshop/)**: click "Try a sample photo", then click the words on the sign.

![The same made-up shop wall before and after three edits](docs/before-after.jpg)

*The sample picture that comes with the app. Two texts were changed and one line was erased.*

## What it does

- Changes text in a picture: click a word, or draw a box or a circle around a few words, then type.
- Moves a word: drag it, and its real letters come along while the empty spot is filled in.
- Removes things: paint over them and the area is filled in from the picture around it.
- Has the usual editor tools: layers with blend modes, brush, eraser, crop, rotate, flip, color picker, adjustments and 60 steps of undo.
- Finds a matching font among about 100 Google fonts, the fonts on your computer, or font files that you add.
- Saves as JPG, PNG or WebP. Hold a button to compare with the original.
- Keeps your picture in the browser. Only the text reader and the fonts are loaded from the internet.

## How it works

It is plain JavaScript with no build step. `App` draws the canvas and handles the mouse and keys, `Doc` holds the layers and the undo history, and `Tools` has one object for each tool. Picking a text starts a short chain: measure the letters, fill in the background, read the words, find the font, then draw the new text as a normal layer that can still be edited.

- [`js/analyze.js`](js/analyze.js) splits the text color from the background, finds the angle and the lines, and then matches the font. It draws the same words in every font, compares overlap, width and stroke thickness, and checks the best 40 again at the size the text has in the photo.
- [`js/inpaint.js`](js/inpaint.js) is the content-aware fill: PatchMatch on up to 7 image sizes, from small to large, with a last step that copies real pixels. For thin shapes like letters it also corrects the brightness to match the edge of the hole.
- [`js/pagetext.js`](js/pagetext.js) lets you click text that the reader missed. It splits the colors around the click with k-means, finds the letter shapes, and grows along the line to the whole word.
- [`js/text.js`](js/text.js) draws the new text. Four free corners put it on an angled surface (a homography), and blur, grain and light are taken from the photo.
- [`js/ocr.js`](js/ocr.js) reads the text at three sizes and keeps the answer it is most sure of.

![The editor while the sign text is being changed](docs/editor.jpg)

## Run it

You need Python 3 and an internet connection for the fonts and the text reader.

```
python serve.py
```

Then open http://127.0.0.1:8642 in Chrome and click "Try a sample photo". The reader is set to English.

## Built with

JavaScript, HTML canvas, CSS, Tesseract.js, Google Fonts, and a small Python server for local use.

## Status

Prototype, November 2026. Checked in Chrome on Windows. Made for signs, posters and your own pictures, not for changing documents.
