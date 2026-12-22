from PIL import Image
import os
im = Image.open('analysis/shots/full/final_screen.png').convert('RGB')
im.save('docs/screenshots/results.jpg', 'JPEG', quality=88, optimize=True, progressive=True)
print('results.jpg', round(os.path.getsize('docs/screenshots/results.jpg') / 1024), 'KB')
