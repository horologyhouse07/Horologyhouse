#!/usr/bin/ruby
# Makes the web versions of the photos in ../Final shoots and the step pictures in ../Process images. Only converts what is new or changed.
# A strap folder may also hold model.png or model.jpeg, the strap worn on a wrist. It is cut to 3:4 around the strap. The "model" column in
# content/straps.csv says where the middle of the strap is, in percent from the left and from the top. Leave it empty for the middle of the photo.
require 'csv'; require 'json'; require 'fileutils'; require 'thread'
Dir.chdir(File.expand_path(__dir__))
SRC = ENV['PHOTOS'] || '../Final shoots'
VIEW_FILES = { 'flat'=>'a', 'close'=>'b', 'lining'=>'c', 'case'=>'d', 'hand'=>'e', 'crossed'=>'f' }
SWAPPED = %w[HH-CM2 HH-CT1-2] # in these two folders, e and f were saved the other way round
jobs = Queue.new
add = lambda do |src, out, args, crop = nil|
  next if File.exist?(out) && (!File.exist?(src) || File.mtime(out) > File.mtime(src))
  abort "Missing photo: #{src}" unless File.exist?(src)
  jobs << [src, out, args, crop]
end
CSV.read('content/straps.csv', headers: true).each do |s|
  dir = "public/img/#{s['slug']}"; FileUtils.mkdir_p dir
  files = VIEW_FILES.dup
  files['hand'], files['crossed'] = 'f', 'e' if SWAPPED.include?(s['ref'])
  files.each do |view, f|
    src = "#{SRC}/#{s['folder']}/#{f}.png"
    [480, 900, 1500].each { |w| add.(src, "#{dir}/#{view}-#{w}.avif", ['-s','format','avif','-s','formatOptions','52','--resampleWidth',w.to_s]) }
    add.(src, "#{dir}/#{view}-900.jpg", %w[-s format jpeg -s formatOptions 72 --resampleWidth 900])
  end
  if (worn = Dir["#{SRC}/#{s['folder']}/model.{png,jpg,jpeg}"].first)
    pw, ph = `sips -g pixelWidth -g pixelHeight "#{worn}"`.scan(/pixel\w+: (\d+)/).flatten.map(&:to_i)
    cx, cy = s['model'].to_s.empty? ? [50, 50] : s['model'].split.map(&:to_f)
    w = [pw * 0.82, ph * 0.75].min.to_i / 12 * 12; h = w / 3 * 4 # both sides stay even
    x = (pw * cx / 100 - w / 2).round.clamp(0, pw - w); y = (ph * cy / 100 - h / 2).round.clamp(0, ph - h)
    crop = ['-c', h.to_s, w.to_s, '--cropOffset', y.to_s, x.to_s]
    [480, 900].select { |n| n < w }.each { |n| add.(worn, "#{dir}/worn-#{n}.avif", ['-s','format','avif','-s','formatOptions','55','--resampleWidth',n.to_s], crop) }
    add.(worn, "#{dir}/worn-full.avif", %w[-s format avif -s formatOptions 58], crop)
    add.(worn, "#{dir}/worn-full.jpg", %w[-s format jpeg -s formatOptions 76], crop)
  else
    FileUtils.rm_f Dir["#{dir}/worn-*"]
  end
  flat = "#{SRC}/#{s['folder']}/a.png"
  # sips resizes before it rotates, so the size here is the upright one. Keep both sides even: Chrome cannot show a large AVIF with an odd side.
  [[1600, 1200], [2560, 1920]].each { |w, h| add.(flat, "#{dir}/wide-#{w}.avif", ['-r','90','-s','format','avif','-s','formatOptions','52','--resampleHeightWidth',w.to_s,h.to_s]) }
  add.(flat, "#{dir}/wide-1600.jpg", %w[-r 90 -s format jpeg -s formatOptions 74 --resampleHeightWidth 1600 1200])
  add.(flat, "#{dir}/dot.jpg", ['-c','132','132','--cropOffset','1215',(s['swatch_x'].to_f / 100 * 1728 - 66).round.to_s] + %w[-s format jpeg -s formatOptions 80])
end
# Crafting steps: 1.png to 18.png. Each is cut to 4:5 from the top. Step 16 is cut a little closer.
STEP_SRC = ENV['STEPS'] || '../Process images'
CROP = Hash.new([1696, 2120, 16]).merge(16 => [1600, 2000, 64]) # width, height, distance from the left
FileUtils.mkdir_p 'public/img/process'
JSON.parse(File.read('content/steps.json', encoding: 'UTF-8')).each_index do |i|
  n = i + 1; src = "#{STEP_SRC}/#{n}.png"; w, h, x = CROP[n]
  crop = ['-c', h.to_s, w.to_s, '--cropOffset', '0', x.to_s]
  [640, 960, 1280, 1600].each { |size| add.(src, "public/img/process/#{n}-#{size}.avif", ['-s','format','avif','-s','formatOptions','52','--resampleWidth',size.to_s], crop) }
  add.(src, "public/img/process/#{n}-960.jpg", %w[-s format jpeg -s formatOptions 74 --resampleWidth 960], crop)
end
total = jobs.size
if total > 0
  puts "Converting #{total} photos (first run takes a few minutes)"
  Array.new(6) { Thread.new { until jobs.empty?; j = jobs.pop(true) rescue break; src, out, args, crop = j
    tmp = out.sub(/(\.\w+)\z/, '.part\1')
    if crop # sips resizes before it crops, so cut first
      cut = "#{out}.cut.png"; system('sips', *crop, src, '--out', cut, out: File::NULL, err: File::NULL); src = cut
    end
    system('sips', *args, src, '--out', tmp, out: File::NULL, err: File::NULL) && File.exist?(tmp) ? File.rename(tmp, out) : warn("Could not convert #{src} -> #{out}"); FileUtils.rm_f(cut) if crop; end } }.each(&:join)
end
