import { Compiler } from './src/compiler/pipeline';
import * as path from 'path';
import * as fs from 'fs';

async function runTest() {
    console.log('🚀 XCSS Compiler Test Runner');
    console.log('============================\n');

    // Create output directory if it doesn't exist
    const outputDir = path.join(__dirname, 'dist');
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }

    // Initialize compiler
    const compiler = new Compiler();

    // Test file path
    const testFile = path.join(__dirname, 'examples', 'simple.xcss');
    
    console.log(`📁 Input file: ${testFile}\n`);

    try {
        // Compile the file
        const result = await compiler.compile([testFile], {
            output: outputDir,
            minify: false,
            sourceMap: true,
            force: true
        });

        if (result.success) {
            console.log('✅ Compilation successful!\n');
            
            // Read and display the output
            if (result.files && result.files.length > 0) {
                for (const file of result.files) {
                    console.log(`📄 Output: ${file.output}`);
                    console.log(`   Size: ${file.size} bytes\n`);
                    
                    // Display the generated CSS
                    const css = fs.readFileSync(file.output, 'utf-8');
                    console.log('📝 Generated CSS:');
                    console.log('----------------');
                    console.log(css);
                    console.log('----------------\n');
                }
            }
        } else {
            console.log('❌ Compilation failed!\n');
            if (result.errors) {
                result.errors.forEach(error => {
                    console.error(`  ${error}`);
                });
            }
        }
    } catch (error) {
        console.error('💥 Unexpected error:', error);
    }
}

// Run the test
runTest().catch(console.error);