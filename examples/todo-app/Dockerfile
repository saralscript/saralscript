FROM node:24-alpine
RUN npm install -g saralscript@0.2.0
WORKDIR /app
COPY app.saral ./
COPY public ./public
RUN mkdir data && chown node data
USER node
VOLUME /app/data
ENV PORT=3000
EXPOSE 3000
# APP_HOST is the public name of your app, such as myapp.example.com
CMD ["sh", "-c", "exec saralscript --web-host=\"$APP_HOST\" app.saral"]
