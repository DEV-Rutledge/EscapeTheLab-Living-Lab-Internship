FROM nginx:alpine

# Create broken web app with bugs
RUN echo '<html><head><title>Broken App</title></head><body>' > /usr/share/nginx/html/index.html
RUN echo '<h1>Debug This Application</h1>' >> /usr/share/nginx/html/index.html
RUN echo '<script>' >> /usr/share/nginx/html/index.html
RUN echo '// Bug 1: XSS vulnerability' >> /usr/share/nginx/html/index.html
RUN echo '// Bug 2: CORS misconfiguration' >> /usr/share/nginx/html/index.html
RUN echo 'const secretCode = "FIXED-CORS-XSS";' >> /usr/share/nginx/html/index.html
RUN echo 'console.log("Find the bugs and get the code!");' >> /usr/share/nginx/html/index.html
RUN echo '</script></body></html>' >> /usr/share/nginx/html/index.html

EXPOSE 80