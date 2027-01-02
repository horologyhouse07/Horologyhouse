#!/usr/bin/ruby
# Makes the online copy of the website in ./online. Run build.rb first.
# GitHub shows a project at horologyhouse07.github.io/Horologyhouse/, so every address needs that folder in front of it.
# With your own domain the site sits at the top, so then run: BASE= ruby export.rb
require 'fileutils'
Dir.chdir(File.expand_path(__dir__))
BASE = (ENV['BASE'] || '/Horologyhouse').chomp('/')
OUT = ENV['OUT'] || 'online'
FORM = 'https://horologyhouse.vercel.app'
TOP = Dir.children('public').reject { |f| f.start_with?('.') || f == 'index.html' }.map { |f| Regexp.escape(f) }.join('|')
FileUtils.rm_rf OUT; FileUtils.mkdir_p OUT
system('cp', '-Rc', 'public/.', OUT) or abort('Could not copy the site')
Dir["#{OUT}/**/.DS_Store"].each { |f| FileUtils.rm_f f }
File.write("#{OUT}/.nojekyll", '')
FileUtils.rm_rf "#{OUT}/dashboard" # the dashboard and the visit counter work only on Vercel
Dir["#{OUT}/**/*.html"].each { |f| File.write(f, File.read(f, encoding: 'UTF-8').sub(%(<script src="/_vercel/insights/script.js" defer></script>\n), '')) }
changed = 0
Dir["#{OUT}/**/*.{html,css,js}"].each do |f|
  s = File.read(f, encoding: 'UTF-8')
  t = s.gsub(%r{(?<=["'(\s,=])/(?=(?:#{TOP}|api)(?:[/"'?\#)]|$))}) { changed += 1; "#{BASE}/" }
  t = t.gsub(/(href|action)="\/(?=["#?])/) { changed += 1; %(#{$1}="#{BASE}/) }
  t = t.gsub("#{BASE}/api/", "#{FORM}/api/") unless BASE.empty? # GitHub cannot send email, so its form uses the one on Vercel
  File.write(f, t)
end
puts "Online copy ready in #{OUT}: #{changed} addresses now start with #{BASE.empty? ? '/' : BASE + '/'}"
