const fs = require('fs');
const path = require('path');

class UniqueIdeasManager {
    constructor() {
        this.dataDir = path.join(__dirname, '..', 'data');
        this.ideasFile = path.join(this.dataDir, 'unique-ideas.json');
        this.editorsFile = path.join(this.dataDir, 'editors.json');
        this.thumbnailsFile = path.join(this.dataDir, 'thumbnails.json');
        this.assignmentsFile = path.join(this.dataDir, 'editor-assignments.json');
        
        this.initializeDataFiles();
    }

    initializeDataFiles() {
        // Ensure data directory exists
        if (!fs.existsSync(this.dataDir)) {
            fs.mkdirSync(this.dataDir, { recursive: true });
        }

        // Initialize unique ideas file
        if (!fs.existsSync(this.ideasFile)) {
            const initialIdeas = {
                ideas: [],
                categories: ['Breaking News', 'Analysis', 'Documentary', 'Interview', 'Special Report'],
                lastUpdated: new Date().toISOString()
            };
            fs.writeFileSync(this.ideasFile, JSON.stringify(initialIdeas, null, 2));
        }

        // Initialize editors file
        if (!fs.existsSync(this.editorsFile)) {
            const initialEditors = {
                editors: [
                    {
                        id: 'editor_001',
                        name: 'Ahmed Hassan',
                        expertise: ['Video Editing', 'Motion Graphics'],
                        available: true,
                        workload: 0,
                        rating: 4.8,
                        completedProjects: 45
                    },
                    {
                        id: 'editor_002',
                        name: 'Fatima Khan',
                        expertise: ['Thumbnail Design', 'Graphics'],
                        available: true,
                        workload: 2,
                        rating: 4.9,
                        completedProjects: 67
                    },
                    {
                        id: 'editor_003',
                        name: 'Ali Raza',
                        expertise: ['Video Editing', 'Color Grading'],
                        available: false,
                        workload: 5,
                        rating: 4.7,
                        completedProjects: 32
                    }
                ],
                lastUpdated: new Date().toISOString()
            };
            fs.writeFileSync(this.editorsFile, JSON.stringify(initialEditors, null, 2));
        }

        // Initialize thumbnails file
        if (!fs.existsSync(this.thumbnailsFile)) {
            const initialThumbnails = {
                thumbnails: [],
                templates: [
                    { id: 'template_001', name: 'Breaking News', style: 'urgent' },
                    { id: 'template_002', name: 'Analysis', style: 'professional' },
                    { id: 'template_003', name: 'Documentary', style: 'cinematic' }
                ],
                lastUpdated: new Date().toISOString()
            };
            fs.writeFileSync(this.thumbnailsFile, JSON.stringify(initialThumbnails, null, 2));
        }

        // Initialize editor assignments file
        if (!fs.existsSync(this.assignmentsFile)) {
            const initialAssignments = {
                assignments: [],
                lastUpdated: new Date().toISOString()
            };
            fs.writeFileSync(this.assignmentsFile, JSON.stringify(initialAssignments, null, 2));
        }
    }

    // Unique Ideas Management
    getIdeas() {
        try {
            const data = JSON.parse(fs.readFileSync(this.ideasFile, 'utf8'));
            return data.ideas || [];
        } catch (error) {
            console.error('Error reading ideas:', error);
            return [];
        }
    }

    addIdea(ideaData) {
        try {
            const data = JSON.parse(fs.readFileSync(this.ideasFile, 'utf8'));
            const newIdea = {
                id: `idea_${Date.now()}`,
                title: ideaData.title,
                description: ideaData.description,
                category: ideaData.category,
                priority: ideaData.priority || 'medium',
                status: 'pending',
                createdAt: new Date().toISOString(),
                estimatedDuration: ideaData.estimatedDuration || 30,
                tags: ideaData.tags || [],
                assignedEditor: null,
                thumbnailRequired: ideaData.thumbnailRequired || true
            };
            
            data.ideas.push(newIdea);
            data.lastUpdated = new Date().toISOString();
            fs.writeFileSync(this.ideasFile, JSON.stringify(data, null, 2));
            
            return newIdea;
        } catch (error) {
            console.error('Error adding idea:', error);
            throw error;
        }
    }

    updateIdeaStatus(ideaId, status) {
        try {
            const data = JSON.parse(fs.readFileSync(this.ideasFile, 'utf8'));
            const idea = data.ideas.find(i => i.id === ideaId);
            
            if (idea) {
                idea.status = status;
                idea.updatedAt = new Date().toISOString();
                data.lastUpdated = new Date().toISOString();
                fs.writeFileSync(this.ideasFile, JSON.stringify(data, null, 2));
                return idea;
            }
            
            return null;
        } catch (error) {
            console.error('Error updating idea status:', error);
            throw error;
        }
    }

    // Editor Management
    getEditors() {
        try {
            const data = JSON.parse(fs.readFileSync(this.editorsFile, 'utf8'));
            return data.editors || [];
        } catch (error) {
            console.error('Error reading editors:', error);
            return [];
        }
    }

    getAvailableEditors() {
        return this.getEditors().filter(editor => editor.available && editor.workload < 5);
    }

    assignEditorToIdea(ideaId, editorId) {
        try {
            const ideasData = JSON.parse(fs.readFileSync(this.ideasFile, 'utf8'));
            const editorsData = JSON.parse(fs.readFileSync(this.editorsFile, 'utf8'));
            const assignmentsData = JSON.parse(fs.readFileSync(this.assignmentsFile, 'utf8'));
            
            const idea = ideasData.ideas.find(i => i.id === ideaId);
            const editor = editorsData.editors.find(e => e.id === editorId);
            
            if (!idea || !editor) {
                throw new Error('Idea or editor not found');
            }
            
            if (!editor.available || editor.workload >= 5) {
                throw new Error('Editor not available');
            }
            
            // Create assignment
            const assignment = {
                id: `assignment_${Date.now()}`,
                ideaId: ideaId,
                editorId: editorId,
                ideaTitle: idea.title,
                editorName: editor.name,
                assignedAt: new Date().toISOString(),
                deadline: this.calculateDeadline(idea.estimatedDuration),
                status: 'assigned',
                priority: idea.priority
            };
            
            // Update idea
            idea.assignedEditor = editorId;
            idea.status = 'assigned';
            idea.assignedAt = new Date().toISOString();
            
            // Update editor workload
            editor.workload += 1;
            
            // Save assignment
            assignmentsData.assignments.push(assignment);
            assignmentsData.lastUpdated = new Date().toISOString();
            
            // Save all data
            fs.writeFileSync(this.ideasFile, JSON.stringify(ideasData, null, 2));
            fs.writeFileSync(this.editorsFile, JSON.stringify(editorsData, null, 2));
            fs.writeFileSync(this.assignmentsFile, JSON.stringify(assignmentsData, null, 2));
            
            return assignment;
        } catch (error) {
            console.error('Error assigning editor:', error);
            throw error;
        }
    }

    // Thumbnail Generation
    generateThumbnail(ideaId, templateId, customText) {
        try {
            const thumbnailsData = JSON.parse(fs.readFileSync(this.thumbnailsFile, 'utf8'));
            const ideasData = JSON.parse(fs.readFileSync(this.ideasFile, 'utf8'));
            
            const idea = ideasData.ideas.find(i => i.id === ideaId);
            const template = thumbnailsData.templates.find(t => t.id === templateId);
            
            if (!idea || !template) {
                throw new Error('Idea or template not found');
            }
            
            const thumbnail = {
                id: `thumbnail_${Date.now()}`,
                ideaId: ideaId,
                templateId: templateId,
                title: customText || idea.title,
                style: template.style,
                createdAt: new Date().toISOString(),
                status: 'generated',
                downloadUrl: `/thumbnails/${ideaId}_${Date.now()}.jpg`,
                dimensions: { width: 1920, height: 1080 }
            };
            
            thumbnailsData.thumbnails.push(thumbnail);
            thumbnailsData.lastUpdated = new Date().toISOString();
            fs.writeFileSync(this.thumbnailsFile, JSON.stringify(thumbnailsData, null, 2));
            
            return thumbnail;
        } catch (error) {
            console.error('Error generating thumbnail:', error);
            throw error;
        }
    }

    // Assignment Management
    getAssignments() {
        try {
            const data = JSON.parse(fs.readFileSync(this.assignmentsFile, 'utf8'));
            return data.assignments || [];
        } catch (error) {
            console.error('Error reading assignments:', error);
            return [];
        }
    }

    updateAssignmentStatus(assignmentId, status) {
        try {
            const data = JSON.parse(fs.readFileSync(this.assignmentsFile, 'utf8'));
            const assignment = data.assignments.find(a => a.id === assignmentId);
            
            if (assignment) {
                assignment.status = status;
                assignment.updatedAt = new Date().toISOString();
                
                if (status === 'completed') {
                    assignment.completedAt = new Date().toISOString();
                    // Reduce editor workload
                    this.updateEditorWorkload(assignment.editorId, -1);
                }
                
                data.lastUpdated = new Date().toISOString();
                fs.writeFileSync(this.assignmentsFile, JSON.stringify(data, null, 2));
                return assignment;
            }
            
            return null;
        } catch (error) {
            console.error('Error updating assignment status:', error);
            throw error;
        }
    }

    // Helper Methods
    calculateDeadline(estimatedDuration) {
        const now = new Date();
        const deadline = new Date(now.getTime() + (estimatedDuration * 60 * 60 * 1000)); // hours to milliseconds
        return deadline.toISOString();
    }

    updateEditorWorkload(editorId, change) {
        try {
            const data = JSON.parse(fs.readFileSync(this.editorsFile, 'utf8'));
            const editor = data.editors.find(e => e.id === editorId);
            
            if (editor) {
                editor.workload = Math.max(0, editor.workload + change);
                data.lastUpdated = new Date().toISOString();
                fs.writeFileSync(this.editorsFile, JSON.stringify(data, null, 2));
            }
        } catch (error) {
            console.error('Error updating editor workload:', error);
        }
    }

    // Statistics
    getStats() {
        try {
            const ideas = this.getIdeas();
            const editors = this.getEditors();
            const assignments = this.getAssignments();
            const thumbnails = JSON.parse(fs.readFileSync(this.thumbnailsFile, 'utf8')).thumbnails;
            
            const today = new Date().toDateString();
            
            return {
                totalIdeas: ideas.length,
                pendingIdeas: ideas.filter(i => i.status === 'pending').length,
                assignedIdeas: ideas.filter(i => i.status === 'assigned').length,
                completedIdeas: ideas.filter(i => i.status === 'completed').length,
                totalEditors: editors.length,
                availableEditors: editors.filter(e => e.available && e.workload < 5).length,
                activeAssignments: assignments.filter(a => a.status === 'assigned' || a.status === 'in_progress').length,
                completedToday: assignments.filter(a => 
                    a.completedAt && new Date(a.completedAt).toDateString() === today
                ).length,
                thumbnailsGenerated: thumbnails.length,
                thumbnailsToday: thumbnails.filter(t => 
                    new Date(t.createdAt).toDateString() === today
                ).length
            };
        } catch (error) {
            console.error('Error getting stats:', error);
            return {};
        }
    }
}

module.exports = UniqueIdeasManager;