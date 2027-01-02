#!/usr/bin/ruby
# Builds the website into ./public. Run:  ruby build.rb
require 'erb'; require 'csv'; require 'json'; require 'fileutils'
ROOT = File.expand_path(__dir__); Dir.chdir(ROOT)
Encoding.default_external = Encoding::UTF_8; Encoding.default_internal = Encoding::UTF_8
OUT = 'public'
read = ->(f) { JSON.parse(File.read("content/#{f}.json")) }
SITE = read['site']; LEATHERS = read['leathers']; STEPS = read['steps']; FAQ = read['faq']
STRAPS = CSV.read('content/straps.csv', headers: true).map(&:to_h)
MARK = File.read('assets/img/mark.svg') # the P on its own, for the browser icon
LOGO = File.read('assets/img/logo.svg') # the full name
VIEWS = { 'flat'=>'Laid flat', 'close'=>'Close up', 'hand'=>'In the hand', 'crossed'=>'Buckle and tail', 'case'=>'On a watch case', 'lining'=>'Lining' }
FAMILIES = { 'smooth'=>'Smooth', 'grained'=>'Grained', 'suede'=>'Suede and nubuck', 'exotic'=>'Exotic', 'embossed'=>'Crocodile pattern' }
TONES = { 'tan'=>['Tan','#a85a1c'], 'brown'=>['Brown','#5a3a2c'], 'black'=>['Black','#17171c'], 'blue'=>['Blue','#2b4a73'], 'green'=>['Green','#4c5230'], 'red'=>['Red','#6f1a28'], 'neutral'=>['Neutral','#a08a74'] }
CARE = {
  'smooth'=>'Wipe with a soft, dry cloth. A little neutral leather cream a few times a year keeps it supple. Let it dry flat if it gets wet, away from heat.',
  'suede'=>'Brush lightly with a soft suede brush, always in one direction. Keep creams and polish away from the nap. Blot water and leave it to dry on its own.',
  'exotic'=>'Wipe gently, following the direction of the grain or scales. Use a conditioner made for exotic leather, sparingly. Keep it out of long, direct sun.' }
# What a tanning method means for one leather. Shown on strap pages, only where the tanning is confirmed.
TANNED = {
  'Vegetable-tanned'=>[['Tanning', 'Vegetable-tanned. Hides rest in baths of tannins drawn from bark and plants, then dry slowly.'], ['How it feels', 'Firmer at the start. It softens and takes the shape of your wrist.'],
    ['How it ages', 'Deepens in colour and gains a shine with wear. This is patina.'], ['Water and scratches', 'Marks more easily than chrome-tanned leather, though light marks often blend in over time.']],
  'Chrome-tanned'=>[['Tanning', 'Chrome-tanned. Hides are treated with chromium salts, which work through the leather much faster than plant tannins.'], ['How it feels', 'Soft and flexible from the first day.'],
    ['How it ages', 'Stays close to its original colour for longer than vegetable-tanned leather.'], ['Water and scratches', 'Generally copes better with a splash or a scuff than vegetable-tanned leather. It is still not waterproof.']] }
WORDS = { 12=>'Twelve', 34=>'Thirty-four' }

def h(s) ERB::Util.html_escape(s.to_s) end
def leather(slug) LEATHERS.find { |l| l['slug'] == slug } or abort("No leather called #{slug} in content/leathers.json") end
def strap(slug) STRAPS.find { |s| s['slug'] == slug } or abort("No strap called #{slug} in content/straps.csv") end
def straps_in(slug) STRAPS.select { |s| s['leather'] == slug } end
def leather_link(l) straps_in(l['slug']).size == 1 ? "/straps/#{l['cover']}/" : "/straps/?leather=#{l['slug']}" end
def leather_facts(l)
  rows = TANNED[l['tanning']].to_a.reject { |t, _| t == 'Water and scratches' && l['family'] == 'suede' } # a nap does not shrug off water
  [['Type', FAMILIES[l['family']]]] + rows + [['Lining', l['lining']]] + (l['finish'] ? [['Finish', l['finish']]] : [])
end
def full(s) [leather(s['leather'])['name'], s['style']].compact.reject(&:empty?).join(' ') end
def name(s) "#{full(s)}, #{s['colour']}" end
def word(n) WORDS[n] || n.to_s end
def logo() LOGO.strip.sub('<svg ', '<svg class="logo" aria-hidden="true" ') end
def alt_for(s, v)
  n = "#{full(s)} strap in #{s['colour'].downcase}"
  { 'flat'=>"#{n}, both halves laid flat", 'close'=>"Close view of the #{n}", 'hand'=>"#{n}, bent in the hand", 'crossed'=>"#{n}, tail crossed over the buckle",
    'case'=>"#{n}, fitted to an empty watch case", 'lining'=>"Underside of the #{n}", 'wide'=>"#{n}, both halves laid flat on cloth" }[v]
end
def pic(slug, view, sizes: '100vw', eager: false, alt: nil, cls: nil, style: nil)
  b = "/img/#{slug}/#{view}"; wide = view == 'wide'
  set = (wide ? [1600, 2560] : [480, 900, 1500]).map { |w| "#{b}-#{w}.avif #{w}w" }.join(', ')
  dims = wide ? 'width="1600" height="1200"' : 'width="900" height="1200"'
  %(<picture#{cls ? %( class="#{cls}") : ''}><source type="image/avif" srcset="#{set}" sizes="#{sizes}"><img src="#{b}-#{wide ? 1600 : 900}.jpg" #{dims} alt="#{h(alt || alt_for(strap(slug), view))}"#{eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async"#{style ? %( style="#{style}") : ''}></picture>)
end
def worn?(s) File.exist?("#{OUT}/img/#{s['slug']}/worn-full.jpg") end
def worn_v(s) File.mtime("#{OUT}/img/#{s['slug']}/worn-full.jpg").to_i end # a replaced photo gets a new address, so browsers do not show the old one
WORN_SIZE = Hash.new { |k, slug| k[slug] = `sips -g pixelWidth -g pixelHeight "#{OUT}/img/#{slug}/worn-full.jpg"`.scan(/pixel\w+: (\d+)/).flatten.map(&:to_i) }
def worn_pic(s, sizes: '100vw', alt: nil, cls: nil) # the strap on a wrist
  b = "/img/#{s['slug']}/worn"; v = worn_v(s); w, ht = WORN_SIZE[s['slug']]
  set = ([480, 900].select { |n| n < w }.map { |n| "#{b}-#{n}.avif?v=#{v} #{n}w" } << "#{b}-full.avif?v=#{v} #{w}w").join(', ')
  %(<picture#{cls ? %( class="#{cls}") : ''}><source type="image/avif" srcset="#{set}" sizes="#{sizes}"><img src="#{b}-full.jpg?v=#{v}" width="#{w}" height="#{ht}" alt="#{h(alt || "#{full(s)} strap in #{s['colour'].downcase}, worn on a wrist at a café table")}" loading="lazy" decoding="async"></picture>)
end
def worn_in(slug) straps_in(slug).select { |s| worn?(s) } end
def step_pic(n, eager: false)
  b = "/img/process/#{n}"; v = File.mtime("#{OUT}#{b}-960.jpg").to_i # a replaced picture gets a new address, so browsers do not show the old one
  set = [640, 960, 1280, 1600].map { |w| "#{b}-#{w}.avif?v=#{v} #{w}w" }.join(', ')
  %(<picture><source type="image/avif" srcset="#{set}" sizes="(min-width:900px) 56vw, 100vw"><img src="#{b}-960.jpg?v=#{v}" width="960" height="1200" alt=""#{eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async"></picture>)
end
def swatch(s, size = 40) %(<img class="swatch" src="/img/#{s['slug']}/dot.jpg" width="#{size}" height="#{size}" alt="" loading="lazy">) end
ICONS = {
  'plus'=>'<path d="M12 5v14M5 12h14"/>', 'check'=>'<path d="m5 12.5 4.5 4.5L19 7.5"/>', 'close'=>'<path d="M6 6l12 12M18 6 6 18"/>',
  'left'=>'<path d="M14.5 5.5 8 12l6.5 6.5"/>', 'right'=>'<path d="M9.5 5.5 16 12l-6.5 6.5"/>', 'down'=>'<path d="m6 9.5 6 6 6-6"/>',
  'menu'=>'<path d="M4 9h16M4 15h16"/>', 'minus'=>'<path d="M5 12h14"/>', 'zoom'=>'<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>' }
def icon(n) %(<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">#{ICONS.fetch(n)}</svg>) end

def render(file, locals = {})
  b = binding; locals.each { |k, v| b.local_variable_set(k, v) }
  ERB.new(File.read(file), nil, '-').result(b)
end
def part(n, locals = {}) render("templates/_#{n}.erb", locals) end
# What Google reads about each page: the site's name on the home page, and where a page sits on the others.
def facts(path, title)
  top = SITE['url']
  data = if path == '/'
    [{ '@type'=>'WebSite', '@id'=>"#{top}/#website", 'name'=>SITE['name'], 'url'=>"#{top}/", 'publisher'=>{ '@id'=>"#{top}/#organization" } },
     { '@type'=>'Organization', '@id'=>"#{top}/#organization", 'name'=>SITE['name'], 'url'=>"#{top}/", 'logo'=>"#{top}/favicon.svg" }]
  elsif path.match?(%r{\A/straps/[^/]+/\z})
    crumbs = [['All straps', '/straps/'], [title.split(' | ').first, path]]
    [{ '@type'=>'BreadcrumbList', 'itemListElement'=>crumbs.each_with_index.map { |(n, u), i| { '@type'=>'ListItem', 'position'=>i + 1, 'name'=>n, 'item'=>top + u } } }]
  end
  data ? %(<script type="application/ld+json">#{JSON.generate('@context'=>'https://schema.org', '@graph'=>data).gsub('</', '<\\/')}</script>) : ''
end
$listed = [] # pages for the sitemap, each with its own photos
def page(path, template, title:, desc:, nav: nil, cls: '', noindex: false, locals: {})
  body = render("templates/pages/#{template}.erb", locals)
  html = render('templates/layout.erb', body: body, title: title, desc: desc, nav: nav, path: path, cls: cls, noindex: noindex)
  file = path.end_with?('.html') ? "#{OUT}#{path}" : "#{OUT}#{path}index.html"
  FileUtils.mkdir_p File.dirname(file); File.write(file, html); $pages = $pages.to_i + 1
  return if noindex
  photos = html[/<main.*<\/main>/m].to_s.scan(/<img[^>]* src="(\/img\/[^"]+\.jpg[^"]*)"/).flatten.uniq
  photos.select! { |i| i.start_with?("/img/#{locals[:s]['slug']}/") } if locals[:s] # leave out the other straps shown further down
  $listed << [path, photos]
end

system('/usr/bin/ruby', 'photos.rb') or abort('Photos could not be prepared')
VERSION = Time.now.to_i
Dir["#{OUT}/*"].each { |f| FileUtils.rm_rf(f) unless File.basename(f) == 'img' }
FileUtils.cp_r 'assets', "#{OUT}/assets"
File.write("#{OUT}/favicon.svg", MARK.sub('viewBox="0 0 213 335"', 'viewBox="-65 -4 343 343"').sub('fill="currentColor"', 'fill="#5a3a2c" stroke="#5a3a2c" stroke-width="8"'))
CATALOGUE = STRAPS.map { |s| [s['slug'], { name: full(s), colour: s['colour'], ref: s['ref'], width: s['width'] }] }.to_h
File.write("#{OUT}/assets/js/catalogue.js", "window.HH=#{JSON.generate(CATALOGUE)};\n")

HH = 'Pateena' # the brand; Horology House is the company behind it
page '/', 'home', title: "#{HH}: hand saddle-stitched leather watch straps", desc: 'Leather watch straps in twelve leathers, hand saddle-stitched by specialist craftsmen in India for watch brands, retailers and distributors.', cls: 'home'
page '/straps/', 'straps', title: "All straps | #{HH}", desc: "Browse #{STRAPS.size} leather watch straps by leather, texture and colour.", nav: 'straps'
STRAPS.each { |s| l = leather(s['leather']); page "/straps/#{s['slug']}/", 'strap', title: "#{name(s)} watch strap | #{HH}", desc: "#{name(s)} watch strap, reference #{s['ref']}. #{l['short']}", nav: 'straps', locals: { s: s, l: l } }
page '/our-crafting-process/', 'craft', title: "Our crafting process | #{HH}", desc: 'How a Pateena strap is made, from choosing the hide to the last check, in eighteen steps.', nav: 'craft', cls: 'dark-page'
page '/our-story/', 'story', title: "Our story | #{HH}", desc: 'Leatherworking knowledge from India, design guided by Europe.', nav: 'story'
page '/faq/', 'faq', title: "Questions and answers | #{HH}", desc: 'Lug width, strap length, leather care, how tanning works and trade orders.', nav: 'faq'
page '/enquiry/', 'enquiry', title: "Send an enquiry | #{HH}", desc: 'Tell us which straps, widths and quantities you need, and if you would like your logo engraved.', nav: 'enquiry'
page '/privacy/', 'privacy', title: "Privacy | #{HH}", desc: 'How we handle the details you send us.', noindex: true
page '/404.html', '404', title: "Page not found | #{HH}", desc: 'This page does not exist.', noindex: true
File.write("#{OUT}/sitemap.xml", %(<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n) +
  $listed.map { |u, photos| "<url><loc>#{SITE['url']}#{u}</loc>#{photos.map { |i| "<image:image><image:loc>#{SITE['url']}#{i}</image:loc></image:image>" }.join}</url>\n" }.join + "</urlset>\n")
# Everything about a leather is on its strap pages. Vercel sends the old leather addresses on by itself (vercel.json); these small pages do it everywhere else.
LEATHERS.map { |l| ["/leathers/#{l['slug']}/", "/straps/#{l['cover']}/"] }.unshift(['/leathers/', '/straps/']).each do |old, to|
  FileUtils.mkdir_p "#{OUT}#{old}"
  File.write("#{OUT}#{old}index.html", %(<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><title>This page has moved | #{HH}</title><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=#{to}"></head><body><p><a href="#{to}">See the straps</a></p></body></html>\n))
end
FileUtils.mkdir_p "#{OUT}/dashboard"; FileUtils.cp 'templates/dashboard.html', "#{OUT}/dashboard/index.html" # private: the numbers need a password, see api/stats.mjs
File.write("#{OUT}/robots.txt", "User-agent: *\nDisallow: /api/\n\nSitemap: #{SITE['url']}/sitemap.xml\n")
puts "Built #{$pages} pages, #{STRAPS.size} straps, #{LEATHERS.size} leathers."
