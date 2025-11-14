FROM mysql:8.0

ENV MYSQL_ROOT_PASSWORD=challenge
ENV MYSQL_DATABASE=mystery_db

# Create initialization script
RUN echo 'CREATE TABLE encrypted_data (id INT, data VARCHAR(255));' > /docker-entrypoint-initdb.d/init.sql
RUN echo 'INSERT INTO encrypted_data VALUES (1, "encrypted_code:DB-3421");' >> /docker-entrypoint-initdb.d/init.sql
RUN echo 'CREATE TABLE hints (id INT, hint TEXT);' >> /docker-entrypoint-initdb.d/init.sql
RUN echo 'INSERT INTO hints VALUES (1, "SELECT data FROM encrypted_data WHERE id = 1");' >> /docker-entrypoint-initdb.d/init.sql

EXPOSE 3306