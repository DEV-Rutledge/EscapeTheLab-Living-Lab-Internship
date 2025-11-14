FROM nginx:alpine

# Create misconfigured network setup page
RUN echo '<html><body><h1>Network Configuration Challenge</h1>' > /usr/share/nginx/html/index.html
RUN echo '<p>Current Subnet Mask: 255.255.255.0 (INCORRECT)</p>' >> /usr/share/nginx/html/index.html
RUN echo '<p>Required Subnet Mask: ???</p>' >> /usr/share/nginx/html/index.html
RUN echo '<p>Hint: Check /etc/network/config for clues</p>' >> /usr/share/nginx/html/index.html
RUN echo '<pre>Network Config:\nIP: 192.168.1.100\nGateway: 192.168.1.1\nSubnet: subnet255</pre>' >> /usr/share/nginx/html/index.html
RUN echo '</body></html>' >> /usr/share/nginx/html/index.html

EXPOSE 80