FROM mcr.microsoft.com/playwright:v1.56.1-noble
WORKDIR /test
RUN npm install --no-audit --no-fund playwright@1.56.1
COPY *.browser.mjs ./
CMD ["node","suite.browser.mjs"]
