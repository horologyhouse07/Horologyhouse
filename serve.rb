#!/usr/bin/ruby
# Runs the website on this Mac only. Enquiries sent here are saved in ./enquiries
require 'webrick'; require 'json'; require 'fileutils'
ROOT = File.expand_path(__dir__); PORT = (ENV['PORT'] || 4322).to_i
INBOX = ENV['ENQUIRIES'] || "#{ROOT}/enquiries"
system('/usr/bin/ruby', "#{ROOT}/build.rb") or abort('Build failed')
WEBrick::HTTPUtils::DefaultMimeTypes.merge!('avif' => 'image/avif', 'svg' => 'image/svg+xml', 'js' => 'text/javascript; charset=utf-8', 'css' => 'text/css; charset=utf-8', 'html' => 'text/html; charset=utf-8')

class Enquiry < WEBrick::HTTPServlet::AbstractServlet
  def do_POST(req, res)
    res['Content-Type'] = 'application/json'
    raise ArgumentError, 'too large' if req.body.to_s.bytesize > 60_000
    d = JSON.parse(req.body.to_s.dup.force_encoding('UTF-8'))
    missing = %w[name company country email].select { |k| d[k].to_s.strip.empty? }
    bad = missing.any? || d['email'] !~ /\A[^@\s]+@[^@\s]+\.[^@\s]+\z/
    if bad then res.status = 422; res.body = JSON.generate(ok: false, missing: missing); return end
    if d['website'].to_s.empty?
      FileUtils.mkdir_p INBOX
      File.write("#{INBOX}/#{Time.now.strftime('%Y-%m-%d_%H%M%S')}_#{rand(1000)}.json", JSON.pretty_generate(d.reject { |k, _| k == 'website' }))
    end
    res.status = 200; res.body = JSON.generate(ok: true)
  rescue JSON::ParserError, ArgumentError, TypeError, NoMethodError
    res.status = 400; res.body = JSON.generate(ok: false)
  end
end

class Site < WEBrick::HTTPServer
  def service(req, res)
    super
    res['Cache-Control'] = req.path =~ %r{\A/(img|assets/fonts)/} ? 'max-age=3600' : 'no-cache'
  rescue WEBrick::HTTPStatus::NotFound
    res.status = 404; res['Content-Type'] = 'text/html; charset=utf-8'; res.body = File.read("#{ROOT}/public/404.html")
  end
end
server = Site.new(Port: PORT, BindAddress: '127.0.0.1', DocumentRoot: "#{ROOT}/public", DocumentRootOptions: { FancyIndexing: false }, AccessLog: [])
server.mount '/api/enquiry', Enquiry
%w[INT TERM].each { |s| trap(s) { server.shutdown } }
puts "Horology House is running at http://localhost:#{PORT}"; $stdout.flush
server.start
