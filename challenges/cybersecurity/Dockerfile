FROM nginx:alpine

# Create vulnerable login page
RUN echo '<html><body><h1>Vulnerable Login System</h1>' > /usr/share/nginx/html/index.html
RUN echo '<p>This system has a SQL injection vulnerability</p>' >> /usr/share/nginx/html/index.html
RUN echo '<form><input placeholder="Username"><input placeholder="Password" type="password"></form>' >> /usr/share/nginx/html/index.html
RUN echo '<p>Hint: Try ' >> /usr/share/nginx/html/index.html
RUN echo "' OR '1'='1" >> /usr/share/nginx/html/index.html
RUN echo '</p><p>Vulnerability Type: SQL injection</p>' >> /usr/share/nginx/html/index.html
RUN echo '<p>Fix Required: Input sanitization and prepared statements</p>' >> /usr/share/nginx/html/index.html
RUN echo '</body></html>' >> /usr/share/nginx/html/index.html

EXPOSE 80