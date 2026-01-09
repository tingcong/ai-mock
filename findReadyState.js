const fs = require('fs');
const path = require('path');

function findReadyStateInFile(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n');
    const matches = [];
    
    lines.forEach((line, index) => {
      if (line.includes('readyState')) {
        matches.push({
          file: filePath,
          line: index + 1,
          content: line.trim()
        });
      }
    });
    
    return matches;
  } catch (error) {
    console.error(`Error reading file ${filePath}: ${error.message}`);
    return [];
  }
}

function findReadyStateInDirectory(directoryPath) {
  let allMatches = [];
  
  function traverse(currentPath) {
    const stats = fs.statSync(currentPath);
    
    if (stats.isFile()) {
      if (currentPath.endsWith('.js') || currentPath.endsWith('.ts')) {
        const matches = findReadyStateInFile(currentPath);
        allMatches = [...allMatches, ...matches];
      }
    } else if (stats.isDirectory()) {
      const files = fs.readdirSync(currentPath);
      files.forEach(file => {
        traverse(path.join(currentPath, file));
      });
    }
  }
  
  traverse(directoryPath);
  return allMatches;
}

// 查找后端代码中所有访问readyState的地方
const backendMatches = findReadyStateInDirectory('d:\\git_project\\trae_ai_test\\mockwebsocket\\backend');

console.log('Found readyState references in backend:');
backendMatches.forEach(match => {
  console.log(`${match.file}:${match.line}: ${match.content}`);
});

// 查找前端代码中所有访问readyState的地方
const frontendMatches = findReadyStateInDirectory('d:\\git_project\\trae_ai_test\\mockwebsocket\\frontend');

console.log('\nFound readyState references in frontend:');
frontendMatches.forEach(match => {
  console.log(`${match.file}:${match.line}: ${match.content}`);
});
